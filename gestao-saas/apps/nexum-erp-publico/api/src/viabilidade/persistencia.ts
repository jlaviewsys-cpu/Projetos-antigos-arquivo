// api/src/viabilidade/persistencia.ts — Persistência da análise de viabilidade (R19).
import type { AnaliseViabilidade } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { calcularViabilidadeInvestimento } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoViabilidadePersistencia<T> {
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

interface AnaliseRow {
  id: string;
  nome: string;
  investimento_inicial: number;
  taxa_minima_atratividade: number;
  fluxos_caixa: number[];
  vpl: number;
  tir: number | null;
  payback_simples: number | null;
  payback_descontado: number | null;
  viavel: boolean;
  explicacao: string;
  criado_em: string;
}
const paraAnalise = (r: AnaliseRow): AnaliseViabilidade => ({
  id: r.id,
  nome: r.nome,
  investimentoInicial: r.investimento_inicial,
  taxaMinimaAtratividade: r.taxa_minima_atratividade,
  fluxosCaixa: r.fluxos_caixa,
  vpl: r.vpl,
  tir: r.tir,
  paybackSimples: r.payback_simples,
  paybackDescontado: r.payback_descontado,
  viavel: r.viavel,
  explicacao: r.explicacao,
  criadoEm: r.criado_em,
});
const COLUNAS_ANALISE =
  "id, nome, investimento_inicial, taxa_minima_atratividade, fluxos_caixa, vpl, tir, payback_simples, payback_descontado, viavel, explicacao, criado_em";

/** Calcula e grava uma análise de viabilidade (VPL/TIR/Payback) — evidência exigida pelo R19. */
export async function analisarViabilidade(
  nome: string,
  investimentoInicial: number,
  fluxosCaixa: number[],
  taxaMinimaAtratividade: number
): Promise<ResultadoViabilidadePersistencia<AnaliseViabilidade>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { vpl, tir, paybackSimples, paybackDescontado, viavel, explicacao } = calcularViabilidadeInvestimento(
    investimentoInicial,
    fluxosCaixa,
    taxaMinimaAtratividade
  );

  const { data: row, error } = await ctx.client
    .from("analise_viabilidade")
    .insert({
      tenant_id: ctx.tenantId,
      nome,
      investimento_inicial: investimentoInicial,
      taxa_minima_atratividade: taxaMinimaAtratividade,
      fluxos_caixa: fluxosCaixa,
      vpl,
      tir,
      payback_simples: paybackSimples,
      payback_descontado: paybackDescontado,
      viavel,
      explicacao,
    })
    .select(COLUNAS_ANALISE)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar análise: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "analise_viabilidade",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraAnalise(row as AnaliseRow) };
}

/** Lista o histórico de análises já feitas. */
export async function listarAnalisesViabilidade(): Promise<ResultadoViabilidadePersistencia<AnaliseViabilidade[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client
    .from("analise_viabilidade")
    .select(COLUNAS_ANALISE)
    .eq("tenant_id", ctx.tenantId)
    .order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data as AnaliseRow[]).map(paraAnalise) };
}
