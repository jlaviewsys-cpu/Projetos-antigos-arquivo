import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import {
  db,
  payrollRunsTable,
  payslipsTable,
  employeesTable,
  departmentsTable,
  positionsTable,
  taxBracketsTable,
  esocialEventsTable,
} from "@workspace/db";
import {
  CreatePayrollRunBody,
  ListPayrollRunsQueryParams,
  GetPayrollRunParams,
  DeletePayrollRunParams,
  ClosePayrollRunParams,
  ListPayslipsByRunParams,
  GetPayslipParams,
  GetPayrollRunResponse,
  ListPayrollRunsResponse,
  ClosePayrollRunResponse,
  ListPayslipsByRunResponse,
  GetPayslipResponse,
} from "@workspace/api-zod";
import { calcInss, calcIrrf, calcFgts, round2 } from "../lib/payrollCalc";

const router: IRouter = Router();

router.get("/payroll-runs", async (req, res): Promise<void> => {
  const query = ListPayrollRunsQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const runs = query.data.companyId
    ? await db
        .select()
        .from(payrollRunsTable)
        .where(eq(payrollRunsTable.companyId, query.data.companyId))
        .orderBy(payrollRunsTable.competencia)
    : await db.select().from(payrollRunsTable).orderBy(payrollRunsTable.competencia);

  res.json(ListPayrollRunsResponse.parse(runs));
});

router.post("/payroll-runs", async (req, res): Promise<void> => {
  const parsed = CreatePayrollRunBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [run] = await db
    .insert(payrollRunsTable)
    .values(parsed.data)
    .returning();

  const employees = await db
    .select()
    .from(employeesTable)
    .where(
      and(
        eq(employeesTable.companyId, parsed.data.companyId),
        eq(employeesTable.status, "ativo"),
      ),
    );

  if (employees.length > 0) {
    const departments = await db.select().from(departmentsTable);
    const positions = await db.select().from(positionsTable);

    await db.insert(payslipsTable).values(
      employees.map((employee) => {
        const department = departments.find((d) => d.id === employee.departmentId);
        const position = positions.find((p) => p.id === employee.positionId);
        return {
          payrollRunId: run.id,
          employeeId: employee.id,
          employeeNome: employee.nome,
          departmentNome: department?.nome ?? null,
          cargoNome: position?.nome ?? null,
          competencia: run.competencia,
          salarioBase: employee.salario,
          proventos: [{ descricao: "Salário base", valor: employee.salario }],
          descontos: [],
          baseInss: 0,
          valorInss: 0,
          baseIrrf: 0,
          valorIrrf: 0,
          fgts: 0,
          salarioBruto: employee.salario,
          salarioLiquido: employee.salario,
        };
      }),
    );
  }

  res.status(201).json(GetPayrollRunResponse.parse(run));
});

router.get("/payroll-runs/:id", async (req, res): Promise<void> => {
  const params = GetPayrollRunParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [run] = await db
    .select()
    .from(payrollRunsTable)
    .where(eq(payrollRunsTable.id, params.data.id));

  if (!run) {
    res.status(404).json({ error: "Folha de pagamento não encontrada" });
    return;
  }

  res.json(GetPayrollRunResponse.parse(run));
});

router.delete("/payroll-runs/:id", async (req, res): Promise<void> => {
  const params = DeletePayrollRunParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [run] = await db
    .select()
    .from(payrollRunsTable)
    .where(eq(payrollRunsTable.id, params.data.id));

  if (!run) {
    res.status(404).json({ error: "Folha de pagamento não encontrada" });
    return;
  }

  if (run.status !== "aberta") {
    res.status(400).json({ error: "Só é possível remover folhas abertas" });
    return;
  }

  await db.delete(payrollRunsTable).where(eq(payrollRunsTable.id, params.data.id));

  res.sendStatus(204);
});

router.post("/payroll-runs/:id/close", async (req, res): Promise<void> => {
  const params = ClosePayrollRunParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [run] = await db
    .select()
    .from(payrollRunsTable)
    .where(eq(payrollRunsTable.id, params.data.id));

  if (!run) {
    res.status(404).json({ error: "Folha de pagamento não encontrada" });
    return;
  }

  if (run.status === "fechada") {
    res.status(400).json({ error: "Esta folha já está fechada" });
    return;
  }

  const inssBrackets = await db
    .select()
    .from(taxBracketsTable)
    .where(eq(taxBracketsTable.tabela, "inss"));
  const irrfBrackets = await db
    .select()
    .from(taxBracketsTable)
    .where(eq(taxBracketsTable.tabela, "irrf"));

  const payslips = await db
    .select()
    .from(payslipsTable)
    .where(eq(payslipsTable.payrollRunId, run.id));

  let totalProventos = 0;
  let totalDescontos = 0;
  let totalLiquido = 0;
  let totalFgts = 0;
  let totalInss = 0;
  let totalIrrf = 0;

  for (const slip of payslips) {
    const proventos = slip.proventos as { descricao: string; valor: number }[];
    const salarioBruto = round2(
      proventos.reduce((sum, item) => sum + item.valor, 0),
    );

    const valorInss = calcInss(salarioBruto, inssBrackets);
    const baseIrrf = round2(salarioBruto - valorInss);
    const valorIrrf = calcIrrf(baseIrrf, irrfBrackets);
    const fgts = calcFgts(salarioBruto);

    const descontos = [
      { descricao: "INSS", valor: valorInss },
      ...(valorIrrf > 0 ? [{ descricao: "IRRF", valor: valorIrrf }] : []),
    ];
    const totalDescontosSlip = round2(
      descontos.reduce((sum, item) => sum + item.valor, 0),
    );
    const salarioLiquido = round2(salarioBruto - totalDescontosSlip);

    await db
      .update(payslipsTable)
      .set({
        baseInss: salarioBruto,
        valorInss,
        baseIrrf,
        valorIrrf,
        fgts,
        salarioBruto,
        salarioLiquido,
        descontos,
      })
      .where(eq(payslipsTable.id, slip.id));

    totalProventos += salarioBruto;
    totalDescontos += totalDescontosSlip;
    totalLiquido += salarioLiquido;
    totalFgts += fgts;
    totalInss += valorInss;
    totalIrrf += valorIrrf;
  }

  const [updated] = await db
    .update(payrollRunsTable)
    .set({
      status: "fechada",
      dataFechamento: new Date(),
      totalProventos: round2(totalProventos),
      totalDescontos: round2(totalDescontos),
      totalLiquido: round2(totalLiquido),
      totalFgts: round2(totalFgts),
      totalInss: round2(totalInss),
      totalIrrf: round2(totalIrrf),
      totalFuncionarios: payslips.length,
    })
    .where(eq(payrollRunsTable.id, run.id))
    .returning();

  // Fechamento da folha: dispara automaticamente os eventos eSocial de
  // remuneração (S-1200) e de pagamentos (S-1210) para cada funcionário,
  // pendentes de geração/envio manual.
  const refreshedPayslips = await db
    .select()
    .from(payslipsTable)
    .where(eq(payslipsTable.payrollRunId, run.id));

  if (refreshedPayslips.length > 0) {
    await db.insert(esocialEventsTable).values(
      refreshedPayslips.flatMap((slip) => [
        {
          companyId: run.companyId,
          employeeId: slip.employeeId,
          employeeNome: slip.employeeNome,
          tipo: "s1200_remuneracao" as const,
          competencia: run.competencia,
        },
        {
          companyId: run.companyId,
          employeeId: slip.employeeId,
          employeeNome: slip.employeeNome,
          tipo: "s1210_pagamentos" as const,
          competencia: run.competencia,
        },
      ]),
    );
  }

  res.json(ClosePayrollRunResponse.parse(updated));
});

router.get("/payroll-runs/:id/payslips", async (req, res): Promise<void> => {
  const params = ListPayslipsByRunParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const payslips = await db
    .select()
    .from(payslipsTable)
    .where(eq(payslipsTable.payrollRunId, params.data.id))
    .orderBy(payslipsTable.employeeNome);

  res.json(ListPayslipsByRunResponse.parse(payslips));
});

router.get("/payslips/:id", async (req, res): Promise<void> => {
  const params = GetPayslipParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [payslip] = await db
    .select()
    .from(payslipsTable)
    .where(eq(payslipsTable.id, params.data.id));

  if (!payslip) {
    res.status(404).json({ error: "Holerite não encontrado" });
    return;
  }

  res.json(GetPayslipResponse.parse(payslip));
});

export default router;
