import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import {
  db,
  employeesTable,
  departmentsTable,
  companiesTable,
  payrollRunsTable,
  payslipsTable,
  guiasTable,
  esocialEventsTable,
  vacationsTable,
} from "@workspace/db";
import { computeMissingVacationCycles } from "../lib/vacationCalc";
import {
  GetDashboardSummaryQueryParams,
  GetPayrollSummaryParams,
  GetDashboardSummaryResponse,
  GetPayrollSummaryResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/reports/dashboard", async (req, res): Promise<void> => {
  const query = GetDashboardSummaryQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const companyId = query.data.companyId;
  const companyFilter = companyId ? eq(employeesTable.companyId, companyId) : undefined;

  const activeEmployees = await db
    .select()
    .from(employeesTable)
    .where(
      companyFilter
        ? and(companyFilter, eq(employeesTable.status, "ativo"))
        : eq(employeesTable.status, "ativo"),
    );

  const departments = companyId
    ? await db.select().from(departmentsTable).where(eq(departmentsTable.companyId, companyId))
    : await db.select().from(departmentsTable);

  const companies = await db.select().from(companiesTable);

  const runs = companyId
    ? await db.select().from(payrollRunsTable).where(eq(payrollRunsTable.companyId, companyId))
    : await db.select().from(payrollRunsTable);
  const folhaAberta = runs.find((r) => r.status === "aberta");
  const totalFolhasFechadas = runs.filter((r) => r.status === "fechada").length;

  const guiasPendentesRows = companyId
    ? await db
        .select()
        .from(guiasTable)
        .where(and(eq(guiasTable.companyId, companyId), eq(guiasTable.status, "pendente")))
    : await db.select().from(guiasTable).where(eq(guiasTable.status, "pendente"));

  const eventosPendentesRows = companyId
    ? await db
        .select()
        .from(esocialEventsTable)
        .where(
          and(eq(esocialEventsTable.companyId, companyId), eq(esocialEventsTable.status, "pendente")),
        )
    : await db.select().from(esocialEventsTable).where(eq(esocialEventsTable.status, "pendente"));

  const ultimasGuias = await db
    .select()
    .from(guiasTable)
    .where(companyId ? eq(guiasTable.companyId, companyId) : undefined)
    .orderBy(desc(guiasTable.createdAt))
    .limit(5);

  const ultimosEventosEsocial = await db
    .select()
    .from(esocialEventsTable)
    .where(companyId ? eq(esocialEventsTable.companyId, companyId) : undefined)
    .orderBy(desc(esocialEventsTable.createdAt))
    .limit(5);

  // Alerta de vencimento do certificado digital A1: exigido para
  // transmissão ao eSocial/DCTFWeb/FGTS Digital. Avisa com 30 dias de
  // antecedência do vencimento (e continua avisando após vencido).
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const companiesForAlert = companyId ? companies.filter((c) => c.id === companyId) : companies;
  const certificadosAlerta = companiesForAlert
    .filter((c) => !!c.certificadoA1Validade)
    .map((c) => {
      const validade = new Date(`${c.certificadoA1Validade}T00:00:00Z`);
      const diasParaVencer = Math.round(
        (validade.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
      );
      return {
        companyId: c.id,
        companyNome: c.razaoSocial,
        titular: c.certificadoA1Titular,
        validade: c.certificadoA1Validade as string,
        diasParaVencer,
        vencido: diasParaVencer < 0,
      };
    })
    .filter((c) => c.diasParaVencer <= 30)
    .sort((a, b) => a.diasParaVencer - b.diasParaVencer);

  // Alerta de vencimento de férias: para cada funcionário ativo, calcula (sem
  // persistir) os períodos aquisitivos já completados que ainda não constam
  // como "gozados" no banco, e sinaliza os que estão vencidos (prazo
  // concessivo expirado) ou a vencer em até 60 dias.
  const companyMapForFerias = new Map(companies.map((c) => [c.id, c.razaoSocial]));
  const feriasAlerta: {
    vacationId: number;
    employeeId: number;
    employeeNome: string;
    companyId: number;
    companyNome: string;
    periodoAquisitivoFim: string;
    limiteConcessivo: string;
    diasParaVencer: number;
    vencida: boolean;
  }[] = [];

  for (const employee of activeEmployees) {
    const existingVacations = await db
      .select()
      .from(vacationsTable)
      .where(eq(vacationsTable.employeeId, employee.id));

    const existingFim = existingVacations.map((v) => v.periodoAquisitivoFim);
    const missing = computeMissingVacationCycles({
      dataAdmissao: employee.dataAdmissao,
      today,
      existingCiclosFim: existingFim,
    });

    const pendentes = [
      ...existingVacations
        .filter((v) => v.status === "pendente")
        .map((v) => ({ id: v.id, periodoAquisitivoFim: v.periodoAquisitivoFim, limiteConcessivo: v.limiteConcessivo })),
      ...missing.map((m) => ({ id: 0, periodoAquisitivoFim: m.periodoAquisitivoFim, limiteConcessivo: m.limiteConcessivo })),
    ];

    for (const ciclo of pendentes) {
      const limite = new Date(`${ciclo.limiteConcessivo}T00:00:00Z`);
      const diasParaVencer = Math.round((limite.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (diasParaVencer <= 60) {
        feriasAlerta.push({
          vacationId: ciclo.id,
          employeeId: employee.id,
          employeeNome: employee.nome,
          companyId: employee.companyId,
          companyNome: companyMapForFerias.get(employee.companyId) ?? "",
          periodoAquisitivoFim: ciclo.periodoAquisitivoFim,
          limiteConcessivo: ciclo.limiteConcessivo,
          diasParaVencer,
          vencida: diasParaVencer < 0,
        });
      }
    }
  }
  feriasAlerta.sort((a, b) => a.diasParaVencer - b.diasParaVencer);

  res.json(
    GetDashboardSummaryResponse.parse({
      totalFuncionariosAtivos: activeEmployees.length,
      totalDepartamentos: departments.length,
      totalEmpresas: companies.length,
      folhaAbertaCompetencia: folhaAberta?.competencia ?? null,
      folhaAbertaId: folhaAberta?.id ?? null,
      totalFolhasFechadas,
      eventosEsocialPendentes: eventosPendentesRows.length,
      guiasPendentes: guiasPendentesRows.length,
      ultimasGuias,
      ultimosEventosEsocial,
      certificadosAlerta,
      feriasAlerta,
    }),
  );
});

router.get("/reports/payroll-summary/:payrollRunId", async (req, res): Promise<void> => {
  const params = GetPayrollSummaryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [payrollRun] = await db
    .select()
    .from(payrollRunsTable)
    .where(eq(payrollRunsTable.id, params.data.payrollRunId));

  if (!payrollRun) {
    res.status(404).json({ error: "Folha de pagamento não encontrada" });
    return;
  }

  const payslips = await db
    .select()
    .from(payslipsTable)
    .where(eq(payslipsTable.payrollRunId, payrollRun.id));

  const employees = await db.select().from(employeesTable);
  const departments = await db.select().from(departmentsTable);

  const groups = new Map<
    string,
    {
      departmentId: number | null;
      departmentNome: string;
      totalFuncionarios: number;
      totalProventos: number;
      totalDescontos: number;
      totalLiquido: number;
    }
  >();

  for (const slip of payslips) {
    const employee = employees.find((e) => e.id === slip.employeeId);
    const department = departments.find((d) => d.id === employee?.departmentId);
    const key = department ? String(department.id) : "sem-departamento";
    const proventos = slip.proventos as { descricao: string; valor: number }[];
    const descontos = slip.descontos as { descricao: string; valor: number }[];
    const totalProventosSlip = proventos.reduce((sum, item) => sum + item.valor, 0);
    const totalDescontosSlip = descontos.reduce((sum, item) => sum + item.valor, 0);

    const existing = groups.get(key) ?? {
      departmentId: department?.id ?? null,
      departmentNome: department?.nome ?? "Sem departamento",
      totalFuncionarios: 0,
      totalProventos: 0,
      totalDescontos: 0,
      totalLiquido: 0,
    };

    existing.totalFuncionarios += 1;
    existing.totalProventos += totalProventosSlip;
    existing.totalDescontos += totalDescontosSlip;
    existing.totalLiquido += slip.salarioLiquido;

    groups.set(key, existing);
  }

  res.json(
    GetPayrollSummaryResponse.parse({
      payrollRun,
      porDepartamento: Array.from(groups.values()),
    }),
  );
});

export default router;
