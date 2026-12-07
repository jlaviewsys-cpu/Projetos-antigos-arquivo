import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, asoExamsTable, occurrencesTable } from "@workspace/db";
import { CreateAsoExamBody, CreateOccurrenceBody } from "@workspace/api-zod";
import { requireStaff, scopeToOwnEmployee } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/aso-exams", scopeToOwnEmployee, async (req, res): Promise<void> => {
  const employeeId = Number(req.query.employeeId);
  const exams = await db
    .select()
    .from(asoExamsTable)
    .where(req.query.employeeId !== undefined && Number.isFinite(employeeId) ? eq(asoExamsTable.employeeId, employeeId) : undefined)
    .orderBy(desc(asoExamsTable.data));
  res.json(exams);
});

router.post("/aso-exams", requireStaff, async (req, res): Promise<void> => {
  const parsed = CreateAsoExamBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [exam] = await db
    .insert(asoExamsTable)
    .values({
      ...parsed.data,
      data: parsed.data.data.toISOString().slice(0, 10),
      validade: parsed.data.validade ? parsed.data.validade.toISOString().slice(0, 10) : null,
    })
    .returning();
  res.status(201).json(exam);
});

router.delete("/aso-exams/:id", requireStaff, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [exam] = await db.delete(asoExamsTable).where(eq(asoExamsTable.id, id)).returning();
  if (!exam) {
    res.status(404).json({ error: "Exame não encontrado" });
    return;
  }
  res.sendStatus(204);
});

router.get("/occurrences", scopeToOwnEmployee, async (req, res): Promise<void> => {
  const employeeId = Number(req.query.employeeId);
  const items = await db
    .select()
    .from(occurrencesTable)
    .where(req.query.employeeId !== undefined && Number.isFinite(employeeId) ? eq(occurrencesTable.employeeId, employeeId) : undefined)
    .orderBy(desc(occurrencesTable.data));
  res.json(items);
});

router.post("/occurrences", requireStaff, async (req, res): Promise<void> => {
  const parsed = CreateOccurrenceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [item] = await db
    .insert(occurrencesTable)
    .values({
      ...parsed.data,
      data: parsed.data.data.toISOString().slice(0, 10),
      registradoPor: req.user?.nome ?? null,
    })
    .returning();
  res.status(201).json(item);
});

router.delete("/occurrences/:id", requireStaff, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [item] = await db.delete(occurrencesTable).where(eq(occurrencesTable.id, id)).returning();
  if (!item) {
    res.status(404).json({ error: "Ocorrência não encontrada" });
    return;
  }
  res.sendStatus(204);
});

export default router;
