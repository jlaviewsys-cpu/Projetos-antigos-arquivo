// api/src/contratos/persistencia.ts — Persistência de contratos (R23).
import type { Contrato, ContratoDetalhado, ReajusteContrato } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { aplicarReajuste, avaliarAlertaVencimento, calcularDiasParaVencer, montarMarcosContratuais } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoContrato<T> {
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

interface ContratoRow {
  id: string;
  numero: string;
  fornecedor: string;
  objeto: string;
  valor_original: number;
  valor_atual: number;
  data_inicio: string;
  data_vencimento: string;
  indice_reajuste: string;
  criado_em: string;
}
const paraContrato = (r: ContratoRow): Contrato => ({
  id: r.id,
  numero: r.numero,
  fornecedor: r.fornecedor,
  objeto: r.objeto,
  valorOriginal: r.valor_original,
  valorAtual: r.valor_atual,
  dataInicio: r.data_inicio,
  dataVencimento: r.data_vencimento,
  indiceReajuste: r.indice_reajuste,
  criadoEm: r.criado_em,
});
const COLUNAS_CONTRATO = "id, numero, fornecedor, objeto, valor_original, valor_atual, data_inicio, data_vencimento, indice_reajuste, criado_em";

interface ReajusteRow {
  id: string;
  contrato_id: string;
  percentual_indice: number;
  valor_anterior: number;
  valor_novo: number;
  data_aplicacao: string;
  criado_em: string;
}
const paraReajuste = (r: ReajusteRow): ReajusteContrato => ({
  id: r.id,
  contratoId: r.contrato_id,
  percentualIndice: r.percentual_indice,
  valorAnterior: r.valor_anterior,
  valorNovo: r.valor_novo,
  dataAplicacao: r.data_aplicacao,
  criadoEm: r.criado_em,
});
const COLUNAS_REAJUSTE = "id, contrato_id, percentual_indice, valor_anterior, valor_novo, data_aplicacao, criado_em";

/** Cadastra um contrato — valorAtual começa igual ao valorOriginal (ainda sem reajustes). */
export async function cadastrarContrato(
  numero: string,
  fornecedor: string,
  objeto: string,
  valorOriginal: number,
  dataInicio: string,
  dataVencimento: string,
  indiceReajuste: string
): Promise<ResultadoContrato<Contrato>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: row, error } = await ctx.client
    .from("contrato")
    .insert({
      tenant_id: ctx.tenantId,
      numero,
      fornecedor,
      objeto,
      valor_original: valorOriginal,
      valor_atual: valorOriginal,
      data_inicio: dataInicio,
      data_vencimento: dataVencimento,
      indice_reajuste: indiceReajuste,
    })
    .select(COLUNAS_CONTRATO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar contrato: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "contrato",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraContrato(row as ContratoRow) };
}

async function acharContrato(
  client: NonNullable<ReturnType<typeof supabaseAdmin>>,
  tenantId: string,
  numero: string
): Promise<{ ok: true; row: ContratoRow } | { ok: false; motivo: string }> {
  const { data, error } = await client.from("contrato").select(COLUNAS_CONTRATO).eq("tenant_id", tenantId).eq("numero", numero).maybeSingle();
  if (error) return { ok: false, motivo: error.message };
  if (!data) return { ok: false, motivo: "Contrato não encontrado — cadastre um antes." };
  return { ok: true, row: data as ContratoRow };
}

/** Aplica um reajuste (ex.: IPC-FIPE informado na hora) sobre o valor atual do contrato. */
export async function aplicarReajusteContrato(
  numero: string,
  percentualIndice: number,
  dataAplicacao: string
): Promise<ResultadoContrato<ReajusteContrato>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  const contrato = await acharContrato(ctx.client, ctx.tenantId, numero);
  if (!contrato.ok) return { persistido: false, motivo: contrato.motivo };

  const valorAnterior = contrato.row.valor_atual;
  const valorNovo = aplicarReajuste(valorAnterior, percentualIndice);

  const { data: reajusteRow, error: erroReajuste } = await ctx.client
    .from("reajuste_contrato")
    .insert({
      tenant_id: ctx.tenantId,
      contrato_id: contrato.row.id,
      percentual_indice: percentualIndice,
      valor_anterior: valorAnterior,
      valor_novo: valorNovo,
      data_aplicacao: dataAplicacao,
    })
    .select(COLUNAS_REAJUSTE)
    .single();
  if (erroReajuste || !reajusteRow) {
    return { persistido: false, motivo: `Falha ao gravar reajuste: ${erroReajuste?.message ?? "sem retorno"}` };
  }

  const { error: erroUpdate } = await ctx.client
    .from("contrato")
    .update({ valor_atual: valorNovo })
    .eq("tenant_id", ctx.tenantId)
    .eq("id", contrato.row.id);
  if (erroUpdate) return { persistido: false, motivo: `Reajuste gravado, mas falhou ao atualizar o contrato: ${erroUpdate.message}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: "contrato",
    entidadeId: contrato.row.id,
    antes: { valor_atual: valorAnterior },
    depois: { valor_atual: valorNovo, reajuste: reajusteRow },
  });

  return { persistido: true, dados: paraReajuste(reajusteRow as ReajusteRow) };
}

/** Lista todos os contratos (visão resumida — sem marcos, sem reajustes). */
export async function listarContratos(): Promise<ResultadoContrato<Contrato[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client.from("contrato").select(COLUNAS_CONTRATO).eq("tenant_id", ctx.tenantId).order("data_vencimento");
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data as ContratoRow[]).map(paraContrato) };
}

/**
 * Detalhe completo de um contrato (evidência do R23): reajustes, marcos
 * contratuais e o alerta de vencimento, calculados contra a data de
 * referência e o limiar informados na hora.
 */
export async function obterContratoDetalhado(
  numero: string,
  dataReferencia: string,
  limiarDias: number
): Promise<ResultadoContrato<ContratoDetalhado>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  const contrato = await acharContrato(ctx.client, ctx.tenantId, numero);
  if (!contrato.ok) return { persistido: false, motivo: contrato.motivo };

  const { data: reajustesData, error: erroReajustes } = await ctx.client
    .from("reajuste_contrato")
    .select(COLUNAS_REAJUSTE)
    .eq("tenant_id", ctx.tenantId)
    .eq("contrato_id", contrato.row.id)
    .order("data_aplicacao");
  if (erroReajustes) return { persistido: false, motivo: erroReajustes.message };

  const reajustes = (reajustesData as ReajusteRow[]).map(paraReajuste);
  const diasParaVencer = calcularDiasParaVencer(contrato.row.data_vencimento, dataReferencia);
  const alerta = avaliarAlertaVencimento(diasParaVencer, limiarDias);
  const marcos = montarMarcosContratuais(
    contrato.row.data_inicio,
    contrato.row.data_vencimento,
    contrato.row.indice_reajuste,
    reajustes.map((r) => ({
      percentualIndice: r.percentualIndice,
      valorAnterior: r.valorAnterior,
      valorNovo: r.valorNovo,
      dataAplicacao: r.dataAplicacao,
    })),
    dataReferencia,
    alerta
  );

  return {
    persistido: true,
    dados: {
      ...paraContrato(contrato.row),
      reajustes,
      marcos,
      diasParaVencer,
      emAlerta: alerta.emAlerta,
      mensagemAlerta: alerta.mensagemAlerta,
    },
  };
}

/** Lista os contratos em alerta de vencimento — a "notificação recebida" exigida como evidência. */
export async function listarAlertasVencimento(dataReferencia: string, limiarDias: number): Promise<ResultadoContrato<ContratoDetalhado[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const contratosResp = await listarContratos();
  if (!contratosResp.persistido) return { persistido: false, motivo: contratosResp.motivo, dados: [] };

  const alertas: ContratoDetalhado[] = [];
  for (const c of contratosResp.dados ?? []) {
    const detalheResp = await obterContratoDetalhado(c.numero, dataReferencia, limiarDias);
    if (detalheResp.persistido && detalheResp.dados?.emAlerta) alertas.push(detalheResp.dados);
  }
  return { persistido: true, dados: alertas };
}
