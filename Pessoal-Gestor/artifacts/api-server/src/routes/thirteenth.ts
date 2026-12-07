import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import {
  db,
  thirteenthSalariesTable,
  employeesTable,
  taxBracketsTable,
} from "@workspace/db";
import {
  ListThirteenthSalariesQueryParams,
  GenerateThirteenthSalariesBody,
  GenerateThirteenthSalariesResponse,
  PayThirteenthSalaryParams,
  PayThirteenthSalaryBody,
  PayThirteenthSalaryResponse,
  ListThirteenthSalariesResponse,
} from "@workspace/api-zod";
import { calcThirteenthSalary } from "../lib/thirteenthCalc";

const router: IRouter = Router();

router.get("/thirteenth-salaries", async (req, res): Promise<void> => {
  const query = ListThirteenthSalariesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { companyId, anoReferencia } = query.data;
  const filters = [
    companyId ? eq(thirteenthSalariesTable.companyId, companyId) : undefined,
    anoReferencia ? eq(thirteenthSalariesTable.anoReferencia, anoReferencia) : undefined,
  ].filter(Boolean) as Parameters<typeof and>;

  const rows = await db
    .select()
    .from(thirteenthSalariesTable)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(thirteenthSalariesTable.employeeNome);

  res.json(ListThirteenthSalariesResponse.parse(rows));
});

router.post("/thirteenth-salaries/generate", async (req, res): Promise<void> => {
  const parsed = GenerateThirteenthSalariesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { companyId, anoReferencia, tipoParcela } = parsed.data;

  const employees = await db
    .select()
    .from(employeesTable)
    .where(and(eq(employeesTable.companyId, companyId), eq(employeesTable.status, "ativo")));

  if (employees.length === 0) {
    res.status(400).json({ error: "Nenhum funcionário ativo encontrado para esta empresa" });
    return;
  }

  // Regenera de forma idempotente: remove os cálculos anteriores da mesma
  // empresa/ano/parcela antes de recalcular.
  await db
    .delete(thirteenthSalariesTable)
    .where(
      and(
        eq(thirteenthSalariesTable.companyId, companyId),
        eq(thirteenthSalariesTable.anoReferencia, anoReferencia),
        eq(thirteenthSalariesTable.tipoParcela, tipoParcela),
      ),
    );

  const inssBrackets = await db
    .select()
    .from(taxBracketsTable)
    .where(and(eq(taxBracketsTable.tabela, "inss"), eq(taxBracketsTable.ano, anoReferencia)));
  const irrfBrackets = await db
    .select()
    .from(taxBracketsTable)
    .where(and(eq(taxBracketsTable.tabela, "irrf"), eq(taxBracketsTable.ano, anoReferencia)));

  const rows = employees.map((employee) => {
    const calc = calcThirteenthSalary({
      salarioBase: employee.salario,
      dataAdmissao: employee.dataAdmissao,
      dataDemissao: null,
      anoReferencia,
      tipoParcela,
      inssBrackets,
      irrfBrackets,
    });

    return {
      companyId,
      employeeId: employee.id,
      employeeNome: employee.nome,
      anoReferencia,
      tipoParcela,
      salarioBase: employee.salario,
      ...calc,
    };
  });

  const inserted = await db.insert(thirteenthSalariesTable).values(rows).returning();

  res.status(201).json(GenerateThirteenthSalariesResponse.parse(inserted));
});

router.post("/thirteenth-salaries/:id/pay", async (req, res): Promise<void> => {
  const params = PayThirteenthSalaryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = PayThirteenthSalaryBody.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const dataPagamento = parsed.data.dataPagamento
    ? parsed.data.dataPagamento.toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  const [updated] = await db
    .update(thirteenthSalariesTable)
    .set({ status: "pago", dataPagamento })
    .where(eq(thirteenthSalariesTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Cálculo de 13º salário não encontrado" });
    return;
  }

  res.json(PayThirteenthSalaryResponse.parse(updated));
});

export default router;
