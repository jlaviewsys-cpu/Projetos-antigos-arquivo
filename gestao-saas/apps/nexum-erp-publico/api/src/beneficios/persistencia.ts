// api/src/beneficios/persistencia.ts — Persistência de tipos específicos de benefício (R47).
import type { BeneficioEspecifico, EmpregadoResumo, TipoBeneficioEspecifico } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { avaliarStatusBeneficio, validarBeneficio } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoBeneficio<T> {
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

interface BeneficioRow {
  id: string;
  empregado_id: string;
  tipo: TipoBeneficioEspecifico;
  data_inicio: string;
  data_fim: string | null;
  valor_mensal: number | null;
  detalhes: Record<string, unknown>;
  criado_em: string;
}
const COLUNAS_BENEFICIO = "id, empregado_id, tipo, data_inicio, data_fim, valor_mensal, detalhes, criado_em";

const hojeISO = () => new Date().toISOString().slice(0, 10);

function paraBeneficio(row: BeneficioRow, empregado: EmpregadoResumo): BeneficioEspecifico {
  return {
    id: row.id,
    empregado,
    tipo: row.tipo,
    dataInicio: row.data_inicio,
    dataFim: row.data_fim,
    valorMensal: row.valor_mensal,
    detalhes: row.detalhes,
    status: avaliarStatusBeneficio(row.data_inicio, row.data_fim, hojeISO()),
    criadoEm: row.criado_em,
  };
}

/** Cadastra um benefício específico — campos exigidos variam por tipo (validarBeneficio, motor.ts). */
export async function criarBeneficio(
  empregadoId: string,
  tipo: TipoBeneficioEspecifico,
  dataInicio: string,
  dataFim: string | null,
  valorMensal: number | null,
  detalhes: Record<string, unknown>
): Promise<ResultadoBeneficio<BeneficioEspecifico>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const validacao = validarBeneficio(tipo, valorMensal, detalhes);
  if (!validacao.valido) return { persistido: false, motivo: validacao.motivo };

  const { data: empregadoRow, error: erroEmpregado } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).eq("id", empregadoId).maybeSingle();
  if (erroEmpregado) return { persistido: false, motivo: erroEmpregado.message };
  if (!empregadoRow) return { persistido: false, motivo: "Empregado não encontrado." };

  const { data: row, error } = await ctx.client
    .from("beneficio_especifico")
    .insert({ tenant_id: ctx.tenantId, empregado_id: empregadoId, tipo, data_inicio: dataInicio, data_fim: dataFim, valor_mensal: valorMensal, detalhes })
    .select(COLUNAS_BENEFICIO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar benefício: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "beneficio_especifico",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraBeneficio(row as BeneficioRow, empregadoRow as EmpregadoResumo) };
}

/** Encerra um benefício — define a data fim (deve ser >= data início). */
export async function encerrarBeneficio(id: string, dataFim: string): Promise<ResultadoBeneficio<BeneficioEspecifico>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: atual, error: erroAtual } = await ctx.client.from("beneficio_especifico").select(COLUNAS_BENEFICIO).eq("tenant_id", ctx.tenantId).eq("id", id).maybeSingle();
  if (erroAtual) return { persistido: false, motivo: erroAtual.message };
  if (!atual) return { persistido: false, motivo: "Benefício não encontrado." };
  const beneficioAtual = atual as BeneficioRow;
  if (dataFim < beneficioAtual.data_inicio) return { persistido: false, motivo: "Data fim não pode ser anterior à data de início." };

  const { data: row, error } = await ctx.client.from("beneficio_especifico").update({ data_fim: dataFim }).eq("tenant_id", ctx.tenantId).eq("id", id).select(COLUNAS_BENEFICIO).single();
  if (error || !row) return { persistido: false, motivo: `Falha ao encerrar benefício: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: "beneficio_especifico",
    entidadeId: id,
    antes: { data_fim: beneficioAtual.data_fim },
    depois: { data_fim: dataFim },
  });

  const { data: empregadoRow } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).eq("id", beneficioAtual.empregado_id).maybeSingle();
  return { persistido: true, dados: paraBeneficio(row as BeneficioRow, empregadoRow as EmpregadoResumo) };
}

/** Lista benefícios do tenant, opcionalmente filtrados por empregado, com status calculado ao vivo. */
export async function listarBeneficios(empregadoId?: string): Promise<ResultadoBeneficio<BeneficioEspecifico[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  let query = ctx.client.from("beneficio_especifico").select(COLUNAS_BENEFICIO).eq("tenant_id", ctx.tenantId);
  if (empregadoId) query = query.eq("empregado_id", empregadoId);
  const { data, error } = await query.order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const rows = data as BeneficioRow[];
  const idsEmpregados = [...new Set(rows.map((r) => r.empregado_id))];
  const empregadosPorId = new Map<string, EmpregadoResumo>();
  if (idsEmpregados.length > 0) {
    const { data: empregados } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).in("id", idsEmpregados);
    for (const e of (empregados as EmpregadoResumo[] | null) ?? []) empregadosPorId.set(e.id, e);
  }

  const lista: BeneficioEspecifico[] = [];
  for (const row of rows) {
    const empregado = empregadosPorId.get(row.empregado_id);
    if (empregado) lista.push(paraBeneficio(row, empregado));
  }
  return { persistido: true, dados: lista };
}
