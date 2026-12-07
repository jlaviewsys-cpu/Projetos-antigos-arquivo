import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, requerimentosTable } from "@workspace/db";
import { CreateRequerimentoBody, DecideRequerimentoBody } from "@workspace/api-zod";
import { requireStaff, scopeToOwnEmployee } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/requerimentos", scopeToOwnEmployee, async (req, res): Promise<void> => {
  const conditions = [];
  const employeeId = Number(req.query.employeeId);
  if (req.query.employeeId !== undefined && Number.isFinite(employeeId)) {
    conditions.push(eq(requerimentosTable.employeeId, employeeId));
  }
  if (typeof req.query.status === "string" && req.query.status) {
    conditions.push(eq(requerimentosTable.status, req.query.status));
  }
  const items = await db
    .select()
    .from(requerimentosTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(requerimentosTable.createdAt));
  res.json(items);
});

router.post("/requerimentos", async (req, res): Promise<void> => {
  const parsed = CreateRequerimentoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const values = { ...parsed.data };
  // Servidor só abre requerimento para si mesmo
  if (req.user?.perfil === "servidor") {
    if (!req.user.employeeId) {
      res.status(403).json({ error: "Usuário sem vínculo de funcionário" });
      return;
    }
    values.employeeId = req.user.employeeId;
  }
  const [item] = await db.insert(requerimentosTable).values(values).returning();
  res.status(201).json(item);
});

router.post("/requerimentos/:id/decidir", requireStaff, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = DecideRequerimentoBody.safeParse(req.body);
  if (!parsed.success || !Number.isFinite(id)) {
    res.status(400).json({ error: "Dados inválidos" });
    return;
  }
  const [item] = await db
    .update(requerimentosTable)
    .set({
      status: parsed.data.status,
      parecer: parsed.data.parecer ?? null,
      aprovadorNome: req.user?.nome ?? "Gestor",
      decididoEm: parsed.data.status === "em_analise" ? null : new Date(),
    })
    .where(eq(requerimentosTable.id, id))
    .returning();
  if (!item) {
    res.status(404).json({ error: "Requerimento não encontrado" });
    return;
  }
  res.json(item);
});

export default router;
