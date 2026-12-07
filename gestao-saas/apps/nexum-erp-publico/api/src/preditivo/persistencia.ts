// api/src/preditivo/persistencia.ts — Persistência de dashboards preditivos (R49).
import type { PontoSerie, ProjecaoPreditiva } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { calcularRegressaoLinear, classificarTendencia, projetarValores, validarSerie } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoPreditivo<T> {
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

interface SerieRow {
  id: string;
  nome: string;
  pontos: PontoSerie[];
  periodos_futuros: number;
  criado_em: string;
}
const COLUNAS_SERIE = "id, nome, pontos, periodos_futuros, criado_em";

function montarProjecao(row: SerieRow): ProjecaoPreditiva {
  const pontosProjetados = projetarValores(row.pontos, row.periodos_futuros);
  const { inclinacao } = calcularRegressaoLinear(row.pontos);
  const mediaValores = row.pontos.reduce((s, p) => s + p.valor, 0) / row.pontos.length;
  return {
    id: row.id,
    nome: row.nome,
    pontosHistoricos: row.pontos,
    pontosProjetados,
    inclinacao: Math.round(inclinacao * 100) / 100,
    tendencia: classificarTendencia(inclinacao, mediaValores),
    criadoEm: row.criado_em,
  };
}

/** Cadastra uma série histórica e devolve a projeção calculada (regressão linear). */
export async function criarSeriePreditiva(nome: string, pontos: PontoSerie[], periodosFuturos: number): Promise<ResultadoPreditivo<ProjecaoPreditiva>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const validacao = validarSerie(pontos);
  if (!validacao.valido) return { persistido: false, motivo: validacao.motivo };

  const { data: row, error } = await ctx.client
    .from("serie_preditiva")
    .insert({ tenant_id: ctx.tenantId, nome, pontos, periodos_futuros: periodosFuturos })
    .select(COLUNAS_SERIE)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar série: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "serie_preditiva",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: montarProjecao(row as SerieRow) };
}

/** Lista as séries preditivas do tenant, com a projeção recalculada ao vivo. */
export async function listarSeriesPreditivas(): Promise<ResultadoPreditivo<ProjecaoPreditiva[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };
  const { data, error } = await ctx.client.from("serie_preditiva").select(COLUNAS_SERIE).eq("tenant_id", ctx.tenantId).order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data as SerieRow[]).map(montarProjecao) };
}
