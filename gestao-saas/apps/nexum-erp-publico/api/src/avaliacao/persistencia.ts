// api/src/avaliacao/persistencia.ts — Persistência da avaliação de desempenho (R10).
import type { AvaliacaoDesempenho, CriterioAvaliacaoDesempenho, EmpregadoResumo } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { calcularNotaFinal, validarCriterios } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoAvaliacao<T> {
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

interface AvaliacaoRow {
  id: string;
  empregado_id: string;
  avaliador_nome: string;
  periodo: string;
  criterios: CriterioAvaliacaoDesempenho[];
  nota_final: number;
  criado_em: string;
}
const COLUNAS_AVALIACAO = "id, empregado_id, avaliador_nome, periodo, criterios, nota_final, criado_em";

function paraAvaliacao(row: AvaliacaoRow, empregado: EmpregadoResumo): AvaliacaoDesempenho {
  return {
    id: row.id,
    empregado,
    avaliadorNome: row.avaliador_nome,
    periodo: row.periodo,
    criterios: row.criterios,
    notaFinal: row.nota_final,
    criadoEm: row.criado_em,
  };
}

/** Aplica uma avaliação de desempenho — nota final calculada a partir dos critérios reais. */
export async function aplicarAvaliacaoDesempenho(
  empregadoId: string,
  avaliadorNome: string,
  periodo: string,
  criterios: CriterioAvaliacaoDesempenho[]
): Promise<ResultadoAvaliacao<AvaliacaoDesempenho>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const validacao = validarCriterios(criterios);
  if (!validacao.valido) return { persistido: false, motivo: validacao.motivo };

  const { data: empregadoRow, error: erroEmpregado } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).eq("id", empregadoId).maybeSingle();
  if (erroEmpregado) return { persistido: false, motivo: erroEmpregado.message };
  if (!empregadoRow) return { persistido: false, motivo: "Empregado não encontrado." };

  const notaFinal = calcularNotaFinal(criterios);

  const { data: row, error } = await ctx.client
    .from("avaliacao_desempenho")
    .insert({ tenant_id: ctx.tenantId, empregado_id: empregadoId, avaliador_nome: avaliadorNome, periodo, criterios, nota_final: notaFinal })
    .select(COLUNAS_AVALIACAO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar avaliação: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "avaliacao_desempenho",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraAvaliacao(row as AvaliacaoRow, empregadoRow as EmpregadoResumo) };
}

/** Lista avaliações do tenant, opcionalmente filtradas por empregado. */
export async function listarAvaliacoesDesempenho(empregadoId?: string): Promise<ResultadoAvaliacao<AvaliacaoDesempenho[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  let query = ctx.client.from("avaliacao_desempenho").select(COLUNAS_AVALIACAO).eq("tenant_id", ctx.tenantId);
  if (empregadoId) query = query.eq("empregado_id", empregadoId);
  const { data, error } = await query.order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const rows = data as AvaliacaoRow[];
  const idsEmpregados = [...new Set(rows.map((r) => r.empregado_id))];
  const empregadosPorId = new Map<string, EmpregadoResumo>();
  if (idsEmpregados.length > 0) {
    const { data: empregados } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).in("id", idsEmpregados);
    for (const e of (empregados as EmpregadoResumo[] | null) ?? []) empregadosPorId.set(e.id, e);
  }

  const lista: AvaliacaoDesempenho[] = [];
  for (const row of rows) {
    const empregado = empregadosPorId.get(row.empregado_id);
    if (empregado) lista.push(paraAvaliacao(row, empregado));
  }
  return { persistido: true, dados: lista };
}
