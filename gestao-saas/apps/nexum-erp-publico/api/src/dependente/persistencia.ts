// api/src/dependente/persistencia.ts — Persistência do cadastro de dependente (R13).
import type { Dependente, EmpregadoResumo, ParentescoDependente } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { validarDependente } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoDependente<T> {
  persistido: boolean;
  motivo?: string;
  dados?: T;
}

async function comTenant(): Promise<
  { ok: true; client: NonNullable<ReturnType<typeof supabaseAdmin>>; tenantId: string } | { ok: false; motivo: string }
> {
  const client = supabaseAdmin();
  if (!client) return { ok: false, motivo: "Supabase não configurado (ver apps/api/.env.example)." };
  const tenantId = await tenantUnicoId(client);
  if (!tenantId) {
    return { ok: false, motivo: "Nenhum tenant cadastrado — rode 0001_fundacao.sql e crie um tenant antes de persistir." };
  }
  return { ok: true, client, tenantId };
}

interface DependenteRow {
  id: string;
  empregado_id: string;
  nome: string;
  data_nascimento: string;
  parentesco: ParentescoDependente;
  criado_em: string;
}
const COLUNAS_DEPENDENTE = "id, empregado_id, nome, data_nascimento, parentesco, criado_em";

function paraDependente(row: DependenteRow, empregado: EmpregadoResumo): Dependente {
  return {
    id: row.id,
    empregado,
    nome: row.nome,
    dataNascimento: row.data_nascimento,
    parentesco: row.parentesco,
    criadoEm: row.criado_em,
  };
}

/** Cadastra um dependente do empregado. */
export async function cadastrarDependente(
  empregadoId: string,
  nome: string,
  dataNascimento: string,
  parentesco: string
): Promise<ResultadoDependente<Dependente>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const validacao = validarDependente(nome, dataNascimento, parentesco);
  if (!validacao.valido) return { persistido: false, motivo: validacao.motivo };

  const { data: empregadoRow, error: erroEmpregado } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).eq("id", empregadoId).maybeSingle();
  if (erroEmpregado) return { persistido: false, motivo: erroEmpregado.message };
  if (!empregadoRow) return { persistido: false, motivo: "Empregado não encontrado." };

  const { data: row, error } = await ctx.client
    .from("dependente")
    .insert({ tenant_id: ctx.tenantId, empregado_id: empregadoId, nome: nome.trim(), data_nascimento: dataNascimento, parentesco })
    .select(COLUNAS_DEPENDENTE)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar dependente: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "dependente",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraDependente(row as DependenteRow, empregadoRow as EmpregadoResumo) };
}

/** Lista dependentes do tenant, opcionalmente filtrados por empregado. */
export async function listarDependentes(empregadoId?: string): Promise<ResultadoDependente<Dependente[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  let query = ctx.client.from("dependente").select(COLUNAS_DEPENDENTE).eq("tenant_id", ctx.tenantId);
  if (empregadoId) query = query.eq("empregado_id", empregadoId);
  const { data, error } = await query.order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const rows = data as DependenteRow[];
  const idsEmpregados = [...new Set(rows.map((r) => r.empregado_id))];
  const empregadosPorId = new Map<string, EmpregadoResumo>();
  if (idsEmpregados.length > 0) {
    const { data: empregados } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).in("id", idsEmpregados);
    for (const e of (empregados as EmpregadoResumo[] | null) ?? []) empregadosPorId.set(e.id, e);
  }

  const lista: Dependente[] = [];
  for (const row of rows) {
    const empregado = empregadosPorId.get(row.empregado_id);
    if (empregado) lista.push(paraDependente(row, empregado));
  }
  return { persistido: true, dados: lista };
}
