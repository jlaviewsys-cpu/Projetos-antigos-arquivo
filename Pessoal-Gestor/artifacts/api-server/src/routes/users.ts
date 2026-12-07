import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { CreateUserBody, UpdateUserBody, ToggleUserMfaBody } from "@workspace/api-zod";
import { hashPassword, generateTotpSecret } from "../lib/auth";
import { requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

function toPublic(u: typeof usersTable.$inferSelect) {
  const { senhaHash, mfaSecret, ...rest } = u;
  return rest;
}

router.get("/users", requireAdmin, async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable).orderBy(usersTable.nome);
  res.json(users.map(toPublic));
});

router.post("/users", requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { senha, ...rest } = parsed.data;
  try {
    const [user] = await db
      .insert(usersTable)
      .values({ ...rest, email: rest.email.toLowerCase().trim(), senhaHash: hashPassword(senha) })
      .returning();
    res.status(201).json(toPublic(user));
  } catch {
    res.status(400).json({ error: "E-mail já cadastrado" });
  }
});

router.patch("/users/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = UpdateUserBody.safeParse(req.body);
  if (!parsed.success || !Number.isFinite(id)) {
    res.status(400).json({ error: "Dados inválidos" });
    return;
  }
  const { senha, ...rest } = parsed.data;
  const updates: Record<string, unknown> = { ...rest };
  if (senha) updates.senhaHash = hashPassword(senha);

  const [user] = await db.update(usersTable).set(updates).where(eq(usersTable.id, id)).returning();
  if (!user) {
    res.status(404).json({ error: "Usuário não encontrado" });
    return;
  }
  res.json(toPublic(user));
});

router.post("/users/:id/mfa", requireAdmin, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = ToggleUserMfaBody.safeParse(req.body);
  if (!parsed.success || !Number.isFinite(id)) {
    res.status(400).json({ error: "Dados inválidos" });
    return;
  }

  const secret = parsed.data.enabled ? generateTotpSecret() : null;
  const [user] = await db
    .update(usersTable)
    .set({ mfaEnabled: parsed.data.enabled, mfaSecret: secret })
    .where(eq(usersTable.id, id))
    .returning();

  if (!user) {
    res.status(404).json({ error: "Usuário não encontrado" });
    return;
  }

  res.json({
    mfaEnabled: user.mfaEnabled,
    secret,
    otpauthUrl: secret
      ? `otpauth://totp/DP%20Master:${encodeURIComponent(user.email)}?secret=${secret}&issuer=DP%20Master`
      : null,
  });
});

export default router;
