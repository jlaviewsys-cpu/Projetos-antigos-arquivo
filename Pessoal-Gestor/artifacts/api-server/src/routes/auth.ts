import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, auditLogsTable } from "@workspace/db";
import { LoginBody } from "@workspace/api-zod";
import { SESSION_COOKIE, COOKIE_SECURE, createSessionToken, verifyPassword, verifyTotp } from "../lib/auth";

const router: IRouter = Router();

function toAuthUser(u: typeof usersTable.$inferSelect) {
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    perfil: u.perfil,
    employeeId: u.employeeId,
    mfaEnabled: u.mfaEnabled,
  };
}

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { email, senha, mfaCode } = parsed.data;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email.toLowerCase().trim()));

  if (!user || !user.ativo || !verifyPassword(senha, user.senhaHash)) {
    res.status(401).json({ error: "E-mail ou senha inválidos" });
    return;
  }

  if (user.mfaEnabled) {
    if (!mfaCode) {
      res.status(401).json({ error: "MFA_REQUIRED" });
      return;
    }
    if (!user.mfaSecret || !verifyTotp(user.mfaSecret, mfaCode)) {
      res.status(401).json({ error: "Código MFA inválido" });
      return;
    }
  }

  res.cookie(SESSION_COOKIE, createSessionToken(user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: COOKIE_SECURE,
    maxAge: 8 * 60 * 60 * 1000,
    path: "/",
  });

  await db.insert(auditLogsTable).values({
    userId: user.id,
    userNome: user.nome,
    acao: "LOGIN",
    entidade: "auth",
    detalhes: `Login de ${user.email}`,
    ip: req.ip,
  });

  res.json(toAuthUser(user));
});

router.post("/auth/logout", (req, res): void => {
  res.clearCookie(SESSION_COOKIE, { path: "/" });
  res.sendStatus(204);
});

router.get("/auth/me", (req, res): void => {
  if (!req.user) {
    res.status(401).json({ error: "Não autenticado" });
    return;
  }
  res.json(toAuthUser(req.user));
});

export default router;
