import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, trainingsTable, trainingParticipantsTable, evaluationsTable } from "@workspace/db";
import {
  CreateTrainingBody,
  UpdateTrainingBody,
  AddTrainingParticipantBody,
  UpdateTrainingParticipantBody,
  CreateEvaluationBody,
} from "@workspace/api-zod";
import { requireStaff, scopeToOwnEmployee } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/trainings", async (_req, res): Promise<void> => {
  const items = await db.select().from(trainingsTable).orderBy(desc(trainingsTable.dataInicio));
  res.json(items);
});

router.post("/trainings", requireStaff, async (req, res): Promise<void> => {
  const parsed = CreateTrainingBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [item] = await db
    .insert(trainingsTable)
    .values({
      ...parsed.data,
      dataInicio: parsed.data.dataInicio.toISOString().slice(0, 10),
      dataFim: parsed.data.dataFim ? parsed.data.dataFim.toISOString().slice(0, 10) : null,
    })
    .returning();
  res.status(201).json(item);
});

router.patch("/trainings/:id", requireStaff, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = UpdateTrainingBody.safeParse(req.body);
  if (!parsed.success || !Number.isFinite(id)) {
    res.status(400).json({ error: "Dados inválidos" });
    return;
  }
  const updates: Record<string, unknown> = {};
  if (parsed.data.status) updates.status = parsed.data.status;
  if (parsed.data.dataFim !== undefined) {
    updates.dataFim = parsed.data.dataFim ? parsed.data.dataFim.toISOString().slice(0, 10) : null;
  }
  const [item] = await db.update(trainingsTable).set(updates).where(eq(trainingsTable.id, id)).returning();
  if (!item) {
    res.status(404).json({ error: "Treinamento não encontrado" });
    return;
  }
  res.json(item);
});

router.get("/trainings/:id/participants", async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const items = await db
    .select()
    .from(trainingParticipantsTable)
    .where(eq(trainingParticipantsTable.trainingId, id));
  res.json(items);
});

router.post("/trainings/:id/participants", requireStaff, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = AddTrainingParticipantBody.safeParse(req.body);
  if (!parsed.success || !Number.isFinite(id)) {
    res.status(400).json({ error: "Dados inválidos" });
    return;
  }
  const [item] = await db
    .insert(trainingParticipantsTable)
    .values({ trainingId: id, employeeId: parsed.data.employeeId })
    .returning();
  res.status(201).json(item);
});

router.patch("/training-participants/:id", requireStaff, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const parsed = UpdateTrainingParticipantBody.safeParse(req.body);
  if (!parsed.success || !Number.isFinite(id)) {
    res.status(400).json({ error: "Dados inválidos" });
    return;
  }
  const [item] = await db
    .update(trainingParticipantsTable)
    .set(parsed.data)
    .where(eq(trainingParticipantsTable.id, id))
    .returning();
  if (!item) {
    res.status(404).json({ error: "Participante não encontrado" });
    return;
  }
  res.json(item);
});

router.get("/evaluations", scopeToOwnEmployee, async (req, res): Promise<void> => {
  const employeeId = Number(req.query.employeeId);
  const items = await db
    .select()
    .from(evaluationsTable)
    .where(req.query.employeeId !== undefined && Number.isFinite(employeeId) ? eq(evaluationsTable.employeeId, employeeId) : undefined)
    .orderBy(desc(evaluationsTable.createdAt));
  res.json(items);
});

router.post("/evaluations", requireStaff, async (req, res): Promise<void> => {
  const parsed = CreateEvaluationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const d = parsed.data;
  const media = Math.round(((d.notaProdutividade + d.notaQualidade + d.notaAssiduidade + d.notaEquipe) / 4) * 100) / 100;
  const [item] = await db.insert(evaluationsTable).values({ ...d, media }).returning();
  res.status(201).json(item);
});

export default router;
