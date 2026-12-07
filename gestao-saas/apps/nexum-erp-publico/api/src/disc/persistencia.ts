// api/src/disc/persistencia.ts — Persistência da avaliação DISC (R46).
import type { AvaliacaoDisc, EmpregadoResumo, PontuacaoDisc, RespostaBlocoDisc } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { calcularPontuacaoDisc, determinarPerfilPrimario, validarRespostasDisc } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoDisc<T> {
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
  respostas: RespostaBlocoDisc[];
  pontuacao_d: number;
  pontuacao_i: number;
  pontuacao_s: number;
  pontuacao_c: number;
  perfil_primario: string;
  aplicada_em: string;
}
const COLUNAS_AVALIACAO = "id, empregado_id, respostas, pontuacao_d, pontuacao_i, pontuacao_s, pontuacao_c, perfil_primario, aplicada_em";

function paraAvaliacao(row: AvaliacaoRow, empregado: EmpregadoResumo): AvaliacaoDisc {
  return {
    id: row.id,
    empregado,
    respostas: row.respostas,
    pontuacao: { D: row.pontuacao_d, I: row.pontuacao_i, S: row.pontuacao_s, C: row.pontuacao_c },
    perfilPrimario: row.perfil_primario,
    aplicadaEm: row.aplicada_em,
  };
}

/** Aplica a avaliação DISC — pontuação e perfil calculados a partir das respostas reais. */
export async function aplicarAvaliacaoDisc(empregadoId: string, respostas: RespostaBlocoDisc[]): Promise<ResultadoDisc<AvaliacaoDisc>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const validacao = validarRespostasDisc(respostas);
  if (!validacao.valido) return { persistido: false, motivo: validacao.motivo };

  const { data: empregadoRow, error: erroEmpregado } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).eq("id", empregadoId).maybeSingle();
  if (erroEmpregado) return { persistido: false, motivo: erroEmpregado.message };
  if (!empregadoRow) return { persistido: false, motivo: "Empregado não encontrado." };

  const pontuacao: PontuacaoDisc = calcularPontuacaoDisc(respostas);
  const perfilPrimario = determinarPerfilPrimario(pontuacao);

  const { data: row, error } = await ctx.client
    .from("avaliacao_disc")
    .insert({
      tenant_id: ctx.tenantId,
      empregado_id: empregadoId,
      respostas,
      pontuacao_d: pontuacao.D,
      pontuacao_i: pontuacao.I,
      pontuacao_s: pontuacao.S,
      pontuacao_c: pontuacao.C,
      perfil_primario: perfilPrimario,
    })
    .select(COLUNAS_AVALIACAO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar avaliação: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "avaliacao_disc",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraAvaliacao(row as AvaliacaoRow, empregadoRow as EmpregadoResumo) };
}

/** Lista avaliações do tenant, opcionalmente filtradas por empregado, mais recentes primeiro. */
export async function listarAvaliacoesDisc(empregadoId?: string): Promise<ResultadoDisc<AvaliacaoDisc[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  let query = ctx.client.from("avaliacao_disc").select(COLUNAS_AVALIACAO).eq("tenant_id", ctx.tenantId);
  if (empregadoId) query = query.eq("empregado_id", empregadoId);
  const { data, error } = await query.order("aplicada_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const rows = data as AvaliacaoRow[];
  const idsEmpregados = [...new Set(rows.map((r) => r.empregado_id))];
  const empregadosPorId = new Map<string, EmpregadoResumo>();
  if (idsEmpregados.length > 0) {
    const { data: empregados } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).in("id", idsEmpregados);
    for (const e of (empregados as EmpregadoResumo[] | null) ?? []) empregadosPorId.set(e.id, e);
  }

  const lista: AvaliacaoDisc[] = [];
  for (const row of rows) {
    const empregado = empregadosPorId.get(row.empregado_id);
    if (empregado) lista.push(paraAvaliacao(row, empregado));
  }
  return { persistido: true, dados: lista };
}
