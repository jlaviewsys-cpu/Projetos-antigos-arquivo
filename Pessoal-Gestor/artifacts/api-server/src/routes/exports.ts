import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, payrollRunsTable, payslipsTable, auditLogsTable } from "@workspace/db";
import { requireStaff } from "../middlewares/auth";

const router: IRouter = Router();

function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function sendCsv(res: Parameters<IRouter["get"]>[1] extends never ? never : any, filename: string, rows: string[][]): void {
  const csv = "\uFEFF" + rows.map((r) => r.map(csvEscape).join(";")).join("\r\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(csv);
}

/** Exportação contábil: lançamentos da folha por conta (integração com sistema contábil) */
router.get("/export/contabil/:runId", requireStaff, async (req, res): Promise<void> => {
  const runId = Number(req.params.runId);
  const [run] = await db.select().from(payrollRunsTable).where(eq(payrollRunsTable.id, runId));
  if (!run) {
    res.status(404).json({ error: "Folha não encontrada" });
    return;
  }
  const slips = await db.select().from(payslipsTable).where(eq(payslipsTable.payrollRunId, runId));

  const rows: string[][] = [["Data", "Conta", "Historico", "Debito", "Credito"]];
  const dataLanc = `${run.competencia}-28`;
  const tot = {
    bruto: slips.reduce((a, s) => a + s.salarioBruto, 0),
    inss: slips.reduce((a, s) => a + s.valorInss, 0),
    irrf: slips.reduce((a, s) => a + s.valorIrrf, 0),
    fgts: slips.reduce((a, s) => a + s.fgts, 0),
    liquido: slips.reduce((a, s) => a + s.salarioLiquido, 0),
  };
  const f = (n: number) => n.toFixed(2).replace(".", ",");
  rows.push([dataLanc, "3.1.1.01 - Salários e Ordenados", `Folha ${run.competencia}`, f(tot.bruto), ""]);
  rows.push([dataLanc, "2.1.2.01 - INSS a Recolher", `INSS retido folha ${run.competencia}`, "", f(tot.inss)]);
  rows.push([dataLanc, "2.1.2.02 - IRRF a Recolher", `IRRF retido folha ${run.competencia}`, "", f(tot.irrf)]);
  rows.push([dataLanc, "2.1.2.03 - Salários a Pagar", `Líquido folha ${run.competencia}`, "", f(tot.liquido)]);
  rows.push([dataLanc, "3.1.1.02 - FGTS", `FGTS folha ${run.competencia}`, f(tot.fgts), ""]);
  rows.push([dataLanc, "2.1.2.04 - FGTS a Recolher", `FGTS folha ${run.competencia}`, "", f(tot.fgts)]);

  void db.insert(auditLogsTable).values({
    userId: req.user?.id, userNome: req.user?.nome, acao: "EXPORT",
    entidade: "export-contabil", entidadeId: String(runId),
    detalhes: `Exportação contábil da folha ${run.competencia}`, ip: req.ip,
  }).catch(() => {});

  sendCsv(res, `contabil_${run.competencia}.csv`, rows);
});

/** Portal da Transparência: relação de remunerações da competência */
router.get("/export/transparencia/:runId", requireStaff, async (req, res): Promise<void> => {
  const runId = Number(req.params.runId);
  const [run] = await db.select().from(payrollRunsTable).where(eq(payrollRunsTable.id, runId));
  if (!run) {
    res.status(404).json({ error: "Folha não encontrada" });
    return;
  }
  const slips = await db.select().from(payslipsTable).where(eq(payslipsTable.payrollRunId, runId));
  const f = (n: number) => n.toFixed(2).replace(".", ",");

  const rows: string[][] = [["Competencia", "Nome", "Cargo", "Lotacao", "RemuneracaoBruta", "Descontos", "RemuneracaoLiquida"]];
  for (const s of slips) {
    rows.push([
      run.competencia,
      s.employeeNome,
      s.cargoNome ?? "",
      s.departmentNome ?? "",
      f(s.salarioBruto),
      f(s.salarioBruto - s.salarioLiquido),
      f(s.salarioLiquido),
    ]);
  }

  void db.insert(auditLogsTable).values({
    userId: req.user?.id, userNome: req.user?.nome, acao: "EXPORT",
    entidade: "export-transparencia", entidadeId: String(runId),
    detalhes: `Exportação Portal da Transparência ${run.competencia}`, ip: req.ip,
  }).catch(() => {});

  sendCsv(res, `transparencia_${run.competencia}.csv`, rows);
});

export default router;
