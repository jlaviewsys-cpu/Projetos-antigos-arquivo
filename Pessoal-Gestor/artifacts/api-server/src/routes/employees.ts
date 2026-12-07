import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, employeesTable, esocialEventsTable, taxBracketsTable } from "@workspace/db";
import {
  CreateEmployeeBody,
  UpdateEmployeeBody,
  GetEmployeeParams,
  UpdateEmployeeParams,
  DeleteEmployeeParams,
  ListEmployeesQueryParams,
  GetEmployeeResponse,
  ListEmployeesResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

/** Converte um valor de data (Date | null | undefined) vindo do zod-coerce para o formato de coluna `date` (string "YYYY-MM-DD"). */
function toDateColumn(value: Date | null | undefined) {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return value.toISOString().slice(0, 10);
}

function toDbEmployee<
  T extends {
    dataNascimento?: Date | null;
    dataAdmissao?: Date;
    dataDemissao?: Date | null;
    rgDataExpedicao?: Date | null;
    cnhValidade?: Date | null;
  },
>(data: T) {
  return {
    ...data,
    dataNascimento: toDateColumn(data.dataNascimento),
    dataAdmissao:
      data.dataAdmissao === undefined ? undefined : data.dataAdmissao.toISOString().slice(0, 10),
    dataDemissao: toDateColumn(data.dataDemissao),
    rgDataExpedicao: toDateColumn(data.rgDataExpedicao),
    cnhValidade: toDateColumn(data.cnhValidade),
  };
}

/** Busca o salário mínimo cadastrado (ano exato ou, na ausência, o ano mais recente disponível). */
async function getSalarioMinimo(ano: number): Promise<number | null> {
  const [exato] = await db
    .select()
    .from(taxBracketsTable)
    .where(and(eq(taxBracketsTable.tabela, "salario_minimo"), eq(taxBracketsTable.ano, ano)));
  if (exato) return exato.valorMinimo;

  const [maisRecente] = await db
    .select()
    .from(taxBracketsTable)
    .where(eq(taxBracketsTable.tabela, "salario_minimo"))
    .orderBy(desc(taxBracketsTable.ano))
    .limit(1);
  return maisRecente?.valorMinimo ?? null;
}

router.get("/employees", async (req, res): Promise<void> => {
  const query = ListEmployeesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const conditions = [];
  if (query.data.companyId != null) {
    conditions.push(eq(employeesTable.companyId, query.data.companyId));
  }
  if (query.data.departmentId != null) {
    conditions.push(eq(employeesTable.departmentId, query.data.departmentId));
  }
  if (query.data.status != null) {
    conditions.push(eq(employeesTable.status, query.data.status));
  }

  const employees = await db
    .select()
    .from(employeesTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(employeesTable.nome);

  res.json(ListEmployeesResponse.parse(employees));
});

router.post("/employees", async (req, res): Promise<void> => {
  const parsed = CreateEmployeeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const salarioMinimo = await getSalarioMinimo(parsed.data.dataAdmissao.getUTCFullYear());
  if (salarioMinimo != null && parsed.data.salario < salarioMinimo) {
    res.status(400).json({
      error: `O salário informado (R$ ${parsed.data.salario.toFixed(2)}) é inferior ao salário mínimo vigente (R$ ${salarioMinimo.toFixed(2)}).`,
    });
    return;
  }

  const [employee] = await db
    .insert(employeesTable)
    .values(toDbEmployee(parsed.data))
    .returning();

  // Rotina de admissão: dispara automaticamente os eventos eSocial
  // obrigatórios ao contratar (S-2200) e o exame médico admissional
  // (S-2220), ambos ficando pendentes de geração/envio manual.
  const competenciaAdmissao = employee.dataAdmissao.slice(0, 7);
  await db.insert(esocialEventsTable).values([
    {
      companyId: employee.companyId,
      employeeId: employee.id,
      employeeNome: employee.nome,
      tipo: "s2200_admissao",
      competencia: competenciaAdmissao,
    },
    {
      companyId: employee.companyId,
      employeeId: employee.id,
      employeeNome: employee.nome,
      tipo: "s2220_exame_medico",
      competencia: competenciaAdmissao,
    },
  ]);

  res.status(201).json(GetEmployeeResponse.parse(employee));
});

router.get("/employees/:id", async (req, res): Promise<void> => {
  const params = GetEmployeeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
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

  res.json(GetEmployeeResponse.parse(employee));
});

router.patch("/employees/:id", async (req, res): Promise<void> => {
  const params = UpdateEmployeeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateEmployeeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  if (parsed.data.salario != null) {
    const anoReferencia = parsed.data.dataAdmissao?.getUTCFullYear() ?? new Date().getFullYear();
    const salarioMinimo = await getSalarioMinimo(anoReferencia);
    if (salarioMinimo != null && parsed.data.salario < salarioMinimo) {
      res.status(400).json({
        error: `O salário informado (R$ ${parsed.data.salario.toFixed(2)}) é inferior ao salário mínimo vigente (R$ ${salarioMinimo.toFixed(2)}).`,
      });
      return;
    }
  }

  const [employee] = await db
    .update(employeesTable)
    .set(toDbEmployee(parsed.data))
    .where(eq(employeesTable.id, params.data.id))
    .returning();

  if (!employee) {
    res.status(404).json({ error: "Funcionário não encontrado" });
    return;
  }

  res.json(GetEmployeeResponse.parse(employee));
});

router.delete("/employees/:id", async (req, res): Promise<void> => {
  const params = DeleteEmployeeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [employee] = await db
    .delete(employeesTable)
    .where(eq(employeesTable.id, params.data.id))
    .returning();

  if (!employee) {
    res.status(404).json({ error: "Funcionário não encontrado" });
    return;
  }

  res.sendStatus(204);
});

export default router;
