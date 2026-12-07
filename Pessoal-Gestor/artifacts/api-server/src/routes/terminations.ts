import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import {
  db,
  employeesTable,
  esocialEventsTable,
  taxBracketsTable,
  terminationsTable,
  guiasTable,
} from "@workspace/db";
import {
  TerminateEmployeeBody,
  GetEmployeeParams,
  GetEmployeeTerminationResponse,
  TerminateEmployeeResponse,
} from "@workspace/api-zod";
import { calcTermination } from "../lib/terminationCalc";
import { calcSeguroDesemprego } from "../lib/seguroDesempregoCalc";
import { round2 } from "../lib/payrollCalc";

const router: IRouter = Router();

router.post("/employees/:id/terminate", async (req, res): Promise<void> => {
  const params = GetEmployeeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = TerminateEmployeeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [employee] = await db
    .select()
    .from(employeesTable)
    .where(eq(employeesTable.id, params.data.id));

  if (!employee) {
    res.status(404).json({ error: "Funcionário não encontrado" });
    return;
  }

  if (employee.status === "inativo") {
    res.status(400).json({ error: "Este funcionário já está inativo" });
    return;
  }

  const ano = parsed.data.dataDemissao.getUTCFullYear();
  const inssBrackets = await db
    .select()
    .from(taxBracketsTable)
    .where(eq(taxBracketsTable.tabela, "inss"));
  const irrfBrackets = await db
    .select()
    .from(taxBracketsTable)
    .where(eq(taxBracketsTable.tabela, "irrf"));
  const [salarioMinimoRow] = await db
    .select()
    .from(taxBracketsTable)
    .where(
      and(eq(taxBracketsTable.tabela, "salario_minimo"), eq(taxBracketsTable.ano, ano)),
    );

  const dataDemissaoStr = parsed.data.dataDemissao.toISOString().slice(0, 10);

  const calc = calcTermination({
    salarioBase: employee.salario,
    dataAdmissao: employee.dataAdmissao,
    dataDemissao: dataDemissaoStr,
    motivo: parsed.data.motivo,
    avisoPrevio: parsed.data.avisoPrevio,
    inssBrackets: inssBrackets.filter((b) => b.ano === ano),
    irrfBrackets: irrfBrackets.filter((b) => b.ano === ano),
  });

  // Rotina de demissão: verifica o direito ao seguro-desemprego seguindo as
  // normas da Lei 7.998/1990 (só cabe em dispensa sem justa causa e exige
  // tempo mínimo de vínculo) e, se elegível, já gera a guia de
  // requerimento do benefício.
  const seguroDesemprego = calcSeguroDesemprego({
    motivo: parsed.data.motivo,
    salarioMedio: employee.salario,
    dataAdmissao: employee.dataAdmissao,
    dataDemissao: dataDemissaoStr,
    salarioMinimo: salarioMinimoRow?.valorMinimo,
  });

  let guiaSeguroDesempregoId: number | null = null;
  if (seguroDesemprego.elegivel) {
    const valorTotal = round2(seguroDesemprego.parcelas * seguroDesemprego.valorParcela);
    const [guia] = await db
      .insert(guiasTable)
      .values({
        companyId: employee.companyId,
        tipo: "seguro_desemprego",
        competencia: dataDemissaoStr.slice(0, 7),
        status: "gerada",
        valor: valorTotal,
        dataGeracao: new Date(),
        parcelas: seguroDesemprego.parcelas,
        valorParcela: seguroDesemprego.valorParcela,
        employeeId: employee.id,
        observacoes: `Requerimento do Seguro-Desemprego de ${employee.nome} — ${seguroDesemprego.parcelas} parcela(s) de R$ ${seguroDesemprego.valorParcela.toFixed(2)}, referente à dispensa sem justa causa em ${dataDemissaoStr}.`,
      })
      .returning();
    guiaSeguroDesempregoId = guia.id;
  }

  const [termination] = await db
    .insert(terminationsTable)
    .values({
      employeeId: employee.id,
      employeeNome: employee.nome,
      companyId: employee.companyId,
      dataDemissao: dataDemissaoStr,
      motivo: parsed.data.motivo,
      avisoPrevio: parsed.data.avisoPrevio,
      ...calc,
      seguroDesempregoElegivel: seguroDesemprego.elegivel,
      seguroDesempregoParcelas: seguroDesemprego.elegivel ? seguroDesemprego.parcelas : null,
      seguroDesempregoValorParcela: seguroDesemprego.elegivel
        ? seguroDesemprego.valorParcela
        : null,
      guiaSeguroDesempregoId,
    })
    .returning();

  await db
    .update(employeesTable)
    .set({ status: "inativo", dataDemissao: dataDemissaoStr })
    .where(eq(employeesTable.id, employee.id));

  // Rotina de demissão: dispara automaticamente o evento eSocial de
  // desligamento (S-2299), pendente de geração/envio manual.
  await db.insert(esocialEventsTable).values({
    companyId: employee.companyId,
    employeeId: employee.id,
    employeeNome: employee.nome,
    tipo: "s2299_demissao",
    competencia: dataDemissaoStr.slice(0, 7),
  });

  res.json(TerminateEmployeeResponse.parse(termination));
});

router.get("/employees/:id/termination", async (req, res): Promise<void> => {
  const params = GetEmployeeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [termination] = await db
    .select()
    .from(terminationsTable)
    .where(eq(terminationsTable.employeeId, params.data.id));

  if (!termination) {
    res.status(404).json({ error: "Rescisão não encontrada" });
    return;
  }

  res.json(GetEmployeeTerminationResponse.parse(termination));
});

export default router;
