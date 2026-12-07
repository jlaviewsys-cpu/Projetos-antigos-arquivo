import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, vacationsTable, employeesTable } from "@workspace/db";
import {
  ListVacationsQueryParams,
  GozarVacationParams,
  GozarVacationBody,
  GozarVacationResponse,
  ListVacationsResponse,
} from "@workspace/api-zod";
import { computeMissingVacationCycles } from "../lib/vacationCalc";
import { round2 } from "../lib/payrollCalc";

const router: IRouter = Router();

/**
 * Garante que todo funcionário ativo tenha um registro de período
 * aquisitivo de férias para cada ciclo de 12 meses já completado desde a
 * admissão — cria os ciclos que ainda não existem (idempotente).
 */
async function syncVacationCycles(companyId?: number) {
  const employees = await db
    .select()
    .from(employeesTable)
    .where(
      companyId
        ? and(eq(employeesTable.companyId, companyId), eq(employeesTable.status, "ativo"))
        : eq(employeesTable.status, "ativo"),
    );

  if (employees.length === 0) return;

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  const toInsert: (typeof vacationsTable.$inferInsert)[] = [];

  for (const employee of employees) {
    const existing = await db
      .select({ periodoAquisitivoFim: vacationsTable.periodoAquisitivoFim })
      .from(vacationsTable)
      .where(eq(vacationsTable.employeeId, employee.id));

    const novos = computeMissingVacationCycles({
      dataAdmissao: employee.dataAdmissao,
      today,
      existingCiclosFim: existing.map((e) => e.periodoAquisitivoFim),
    });

    for (const ciclo of novos) {
      toInsert.push({
        employeeId: employee.id,
        employeeNome: employee.nome,
        companyId: employee.companyId,
        ...ciclo,
        status: "pendente",
      });
    }
  }

  if (toInsert.length > 0) {
    await db.insert(vacationsTable).values(toInsert);
  }
}

router.get("/vacations", async (req, res): Promise<void> => {
  const query = ListVacationsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { companyId, status } = query.data;

  await syncVacationCycles(companyId);

  const filters = [
    companyId ? eq(vacationsTable.companyId, companyId) : undefined,
    status ? eq(vacationsTable.status, status) : undefined,
  ].filter(Boolean) as Parameters<typeof and>;

  const rows = await db
    .select()
    .from(vacationsTable)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(vacationsTable.periodoAquisitivoFim));

  res.json(ListVacationsResponse.parse(rows));
});

router.post("/vacations/:id/gozar", async (req, res): Promise<void> => {
  const params = GozarVacationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = GozarVacationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [vacation] = await db
    .select()
    .from(vacationsTable)
    .where(eq(vacationsTable.id, params.data.id));

  if (!vacation) {
    res.status(404).json({ error: "Período de férias não encontrado" });
    return;
  }

  const [employee] = await db
    .select()
    .from(employeesTable)
    .where(eq(employeesTable.id, vacation.employeeId));

  if (!employee) {
    res.status(404).json({ error: "Funcionário não encontrado" });
    return;
  }

  const diasGozados = parsed.data.diasGozados;
  const diasAbono = parsed.data.diasAbono ?? 0;
  const dataInicioGozo = parsed.data.dataInicioGozo.toISOString().slice(0, 10);
  const dataFimGozo = parsed.data.dataFimGozo.toISOString().slice(0, 10);

  const valorFerias = round2((employee.salario / 30) * diasGozados);
  const valorTerco = round2(valorFerias / 3);
  const valorAbono = diasAbono > 0 ? round2((employee.salario / 30) * diasAbono * (4 / 3)) : 0;

  const [updated] = await db
    .update(vacationsTable)
    .set({
      status: "gozada",
      dataInicioGozo,
      dataFimGozo,
      diasGozados,
      diasAbono,
      valorFerias,
      valorTerco,
      valorAbono,
    })
    .where(eq(vacationsTable.id, params.data.id))
    .returning();

  res.json(GozarVacationResponse.parse(updated));
});

export default router;
