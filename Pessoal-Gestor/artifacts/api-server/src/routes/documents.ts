import crypto from "node:crypto";
import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, documentsTable } from "@workspace/db";
import { CreateDocumentBody } from "@workspace/api-zod";
import { requireStaff, scopeToOwnEmployee } from "../middlewares/auth";

const router: IRouter = Router();

const MAX_SIZE = 8 * 1024 * 1024; // 8MB

function toMeta(d: typeof documentsTable.$inferSelect) {
  const { conteudoBase64, ...rest } = d;
  return rest;
}

router.get("/documents", scopeToOwnEmployee, async (req, res): Promise<void> => {
  const employeeId = Number(req.query.employeeId);
  const docs = await db
    .select()
    .from(documentsTable)
    .where(req.query.employeeId !== undefined && Number.isFinite(employeeId) ? eq(documentsTable.employeeId, employeeId) : undefined)
    .orderBy(desc(documentsTable.createdAt));
  res.json(docs.map(toMeta));
});

router.post("/documents", requireStaff, async (req, res): Promise<void> => {
  const parsed = CreateDocumentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const tamanho = Buffer.byteLength(parsed.data.conteudoBase64, "base64");
  if (tamanho > MAX_SIZE) {
    res.status(400).json({ error: "Arquivo excede o limite de 8MB" });
    return;
  }
  const [doc] = await db.insert(documentsTable).values({ ...parsed.data, tamanho }).returning();
  res.status(201).json(toMeta(doc));
});

router.get("/documents/:id", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [doc] = await db.select().from(documentsTable).where(eq(documentsTable.id, id));
  if (!doc) {
    res.status(404).json({ error: "Documento não encontrado" });
    return;
  }
  if (req.user?.perfil === "servidor" && doc.employeeId !== req.user.employeeId) {
    res.status(403).json({ error: "Acesso negado a documento de outro funcionário" });
    return;
  }
  res.json(doc);
});

router.delete("/documents/:id", requireStaff, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [doc] = await db.select().from(documentsTable).where(eq(documentsTable.id, id));
  if (!doc) {
    res.status(404).json({ error: "Documento não encontrado" });
    return;
  }
  if (doc.assinadoEm) {
    res.status(400).json({ error: "Documento assinado não pode ser excluído" });
    return;
  }
  await db.delete(documentsTable).where(eq(documentsTable.id, id));
  res.sendStatus(204);
});

router.post("/documents/:id/assinar", requireStaff, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [doc] = await db.select().from(documentsTable).where(eq(documentsTable.id, id));
  if (!doc) {
    res.status(404).json({ error: "Documento não encontrado" });
    return;
  }
  if (doc.assinadoEm) {
    res.status(400).json({ error: "Documento já assinado" });
    return;
  }
  const hash = crypto.createHash("sha256").update(doc.conteudoBase64).digest("hex");
  const [updated] = await db
    .update(documentsTable)
    .set({
      assinadoPor: req.user?.nome ?? "Usuário",
      assinadoCpf: null,
      assinadoEm: new Date(),
      hashAssinatura: hash,
    })
    .where(eq(documentsTable.id, id))
    .returning();
  res.json(toMeta(updated));
});

export default router;
