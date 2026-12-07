import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, employeeBenefitsTable } from "@workspace/db";
import { CreateBenefitBody } from "@workspace/api-zod";
import { requireStaff, scopeToOwnEmployee } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/benefits", scopeToOwnEmployee, async (req, res): Promise<void> => {
  const employeeId = Number(req.query.employeeId);
  const benefits = await db
    .select()
    .from(employeeBenefitsTable)
    .where(req.query.employeeId !== undefined && Number.isFinite(employeeId) ? eq(employeeBenefitsTable.employeeId, employeeId) : undefined)
    .orderBy(employeeBenefitsTable.employeeId);
  res.json(benefits);
});

router.post("/benefits", requireStaff, async (req, res): Promise<void> => {
  const parsed = CreateBenefitBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [benefit] = await db.insert(employeeBenefitsTable).values(parsed.data).returning();
  res.status(201).json(benefit);
});

router.delete("/benefits/:id", requireStaff, async (req, res): Promise<void> => {
  const id = Number(req.params.id);
  const [benefit] = await db.delete(employeeBenefitsTable).where(eq(employeeBenefitsTable.id, id)).returning();
  if (!benefit) {
    res.status(404).json({ error: "Benefício não encontrado" });
    return;
  }
  res.sendStatus(204);
});

export default router;
