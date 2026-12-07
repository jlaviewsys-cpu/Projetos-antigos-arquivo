// api/src/assinatura/persistencia.ts — Persistência da assinatura eletrônica do espelho de
// ponto (R06).
import type { AssinaturaEspelhoPonto, EmpregadoResumo, PapelAssinatura } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { avaliarAssinatura } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoAssinaturaPersistida<T> {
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

interface AssinaturaRow {
  id: string;
  empregado_id: string;
  competencia: string;
  papel: PapelAssinatura;
  nome_assinante: string;
  assinado_em: string;
}
const COLUNAS_ASSINATURA = "id, empregado_id, competencia, papel, nome_assinante, assinado_em";

function paraAssinatura(row: AssinaturaRow, empregado: EmpregadoResumo): AssinaturaEspelhoPonto {
  return {
    id: row.id,
    empregado,
    competencia: row.competencia,
    papel: row.papel,
    nomeAssinante: row.nome_assinante,
    assinadoEm: row.assinado_em,
  };
}

/** Assina o espelho de ponto de um empregado numa competência — cada papel só assina uma vez. */
export async function assinarEspelho(
  empregadoId: string,
  competencia: string,
  papel: PapelAssinatura,
  nomeAssinante: string
): Promise<ResultadoAssinaturaPersistida<AssinaturaEspelhoPonto>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: empregadoRow, error: erroEmpregado } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).eq("id", empregadoId).maybeSingle();
  if (erroEmpregado) return { persistido: false, motivo: erroEmpregado.message };
  if (!empregadoRow) return { persistido: false, motivo: "Empregado não encontrado." };

  const { data: existente, error: erroExistente } = await ctx.client
    .from("assinatura_espelho_ponto")
    .select(COLUNAS_ASSINATURA)
    .eq("tenant_id", ctx.tenantId)
    .eq("empregado_id", empregadoId)
    .eq("competencia", competencia)
    .eq("papel", papel)
    .maybeSingle();
  if (erroExistente) return { persistido: false, motivo: erroExistente.message };

  const avaliacao = avaliarAssinatura(papel, !!existente);
  if (!avaliacao.permitido) return { persistido: false, motivo: avaliacao.motivo };

  const { data: row, error } = await ctx.client
    .from("assinatura_espelho_ponto")
    .insert({ tenant_id: ctx.tenantId, empregado_id: empregadoId, competencia, papel, nome_assinante: nomeAssinante })
    .select(COLUNAS_ASSINATURA)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar assinatura: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "assinatura_espelho_ponto",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraAssinatura(row as AssinaturaRow, empregadoRow as EmpregadoResumo) };
}

/** Lista assinaturas, opcionalmente filtradas por empregado e/ou competência. */
export async function listarAssinaturas(empregadoId?: string, competencia?: string): Promise<ResultadoAssinaturaPersistida<AssinaturaEspelhoPonto[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  let query = ctx.client.from("assinatura_espelho_ponto").select(COLUNAS_ASSINATURA).eq("tenant_id", ctx.tenantId);
  if (empregadoId) query = query.eq("empregado_id", empregadoId);
  if (competencia) query = query.eq("competencia", competencia);
  const { data, error } = await query.order("assinado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const rows = data as AssinaturaRow[];
  const idsEmpregados = [...new Set(rows.map((r) => r.empregado_id))];
  const empregadosPorId = new Map<string, EmpregadoResumo>();
  if (idsEmpregados.length > 0) {
    const { data: empregados } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).in("id", idsEmpregados);
    for (const e of (empregados as EmpregadoResumo[] | null) ?? []) empregadosPorId.set(e.id, e);
  }

  const lista: AssinaturaEspelhoPonto[] = [];
  for (const row of rows) {
    const empregado = empregadosPorId.get(row.empregado_id);
    if (empregado) lista.push(paraAssinatura(row, empregado));
  }
  return { persistido: true, dados: lista };
}
