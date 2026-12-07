// api/src/protocolo/persistencia.ts — Persistência de protocolo e tramitação (R53).
import type { Processo, StatusProcesso, TramitacaoProcesso } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { avaliarConclusao, avaliarStatusPrazo, avaliarTramitacao, calcularDiasRestantes, gerarNumeroProtocolo } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoProtocolo<T> {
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

interface ProcessoRow {
  id: string;
  numero_protocolo: string;
  assunto: string;
  interessado: string;
  setor_atual: string;
  data_autuacao: string;
  prazo_dias: number;
  status: StatusProcesso;
  criado_em: string;
}
const COLUNAS_PROCESSO = "id, numero_protocolo, assunto, interessado, setor_atual, data_autuacao, prazo_dias, status, criado_em";

interface TramitacaoRow {
  id: string;
  processo_id: string;
  setor_origem: string;
  setor_destino: string;
  observacao: string | null;
  tramitado_em: string;
}
const COLUNAS_TRAMITACAO = "id, processo_id, setor_origem, setor_destino, observacao, tramitado_em";
const paraTramitacao = (r: TramitacaoRow): TramitacaoProcesso => ({ id: r.id, setorOrigem: r.setor_origem, setorDestino: r.setor_destino, observacao: r.observacao, tramitadoEm: r.tramitado_em });

async function buscarTramitacoes(client: NonNullable<ReturnType<typeof supabaseAdmin>>, tenantId: string, processoId: string): Promise<TramitacaoProcesso[]> {
  const { data } = await client.from("tramitacao_processo").select(COLUNAS_TRAMITACAO).eq("tenant_id", tenantId).eq("processo_id", processoId).order("tramitado_em", { ascending: false });
  return ((data as TramitacaoRow[] | null) ?? []).map(paraTramitacao);
}

function montarProcesso(row: ProcessoRow, tramitacoes: TramitacaoProcesso[], hojeISO: string): Processo {
  const diasRestantes = calcularDiasRestantes(row.data_autuacao, row.prazo_dias, hojeISO);
  return {
    id: row.id,
    numeroProtocolo: row.numero_protocolo,
    assunto: row.assunto,
    interessado: row.interessado,
    setorAtual: row.setor_atual,
    dataAutuacao: row.data_autuacao,
    prazoDias: row.prazo_dias,
    status: row.status,
    diasRestantes,
    statusPrazo: avaliarStatusPrazo(diasRestantes),
    tramitacoes,
    criadoEm: row.criado_em,
  };
}

const hojeISO = () => new Date().toISOString().slice(0, 10);

/** Autua um processo — numeração AAAA/NNNNNN calculada a partir da contagem real de processos já autuados no ano. */
export async function autuarProcesso(
  assunto: string,
  interessado: string,
  setorOrigem: string,
  prazoDias: number,
  dataAutuacao: string
): Promise<ResultadoProtocolo<Processo>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const ano = Number(dataAutuacao.slice(0, 4));
  const { count, error: erroCount } = await ctx.client
    .from("processo")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", ctx.tenantId)
    .like("numero_protocolo", `${ano}/%`);
  if (erroCount) return { persistido: false, motivo: erroCount.message };

  const numeroProtocolo = gerarNumeroProtocolo(ano, (count ?? 0) + 1);

  const { data: row, error } = await ctx.client
    .from("processo")
    .insert({
      tenant_id: ctx.tenantId,
      numero_protocolo: numeroProtocolo,
      assunto,
      interessado,
      setor_atual: setorOrigem,
      data_autuacao: dataAutuacao,
      prazo_dias: prazoDias,
      status: "ABERTO",
    })
    .select(COLUNAS_PROCESSO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao autuar processo: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "processo",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: montarProcesso(row as ProcessoRow, [], hojeISO()) };
}

async function acharProcesso(
  client: NonNullable<ReturnType<typeof supabaseAdmin>>,
  tenantId: string,
  processoId: string
): Promise<{ ok: true; row: ProcessoRow } | { ok: false; motivo: string }> {
  const { data, error } = await client.from("processo").select(COLUNAS_PROCESSO).eq("tenant_id", tenantId).eq("id", processoId).maybeSingle();
  if (error) return { ok: false, motivo: error.message };
  if (!data) return { ok: false, motivo: "Processo não encontrado." };
  return { ok: true, row: data as ProcessoRow };
}

/** Encaminha o processo para outro setor — registra a tramitação (linha do tempo) e atualiza o setor atual. */
export async function tramitarProcesso(processoId: string, setorDestino: string, observacao: string | undefined): Promise<ResultadoProtocolo<Processo>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const proc = await acharProcesso(ctx.client, ctx.tenantId, processoId);
  if (!proc.ok) return { persistido: false, motivo: proc.motivo };

  const avaliacao = avaliarTramitacao(proc.row.status);
  if (!avaliacao.permitido) return { persistido: false, motivo: avaliacao.motivo };

  const { data: tramRow, error: erroTram } = await ctx.client
    .from("tramitacao_processo")
    .insert({ tenant_id: ctx.tenantId, processo_id: processoId, setor_origem: proc.row.setor_atual, setor_destino: setorDestino, observacao: observacao?.trim() || null })
    .select(COLUNAS_TRAMITACAO)
    .single();
  if (erroTram || !tramRow) return { persistido: false, motivo: `Falha ao gravar tramitação: ${erroTram?.message ?? "sem retorno"}` };

  const { data: procRow, error: erroUpdate } = await ctx.client
    .from("processo")
    .update({ setor_atual: setorDestino, status: "EM_TRAMITACAO" })
    .eq("tenant_id", ctx.tenantId)
    .eq("id", processoId)
    .select(COLUNAS_PROCESSO)
    .single();
  if (erroUpdate || !procRow) return { persistido: false, motivo: `Falha ao atualizar processo: ${erroUpdate?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: "processo",
    entidadeId: processoId,
    antes: { setor_atual: proc.row.setor_atual, status: proc.row.status },
    depois: { setor_atual: setorDestino, status: "EM_TRAMITACAO", tramitacao: tramRow },
  });

  const tramitacoes = await buscarTramitacoes(ctx.client, ctx.tenantId, processoId);
  return { persistido: true, dados: montarProcesso(procRow as ProcessoRow, tramitacoes, hojeISO()) };
}

async function finalizarProcesso(processoId: string, novoStatus: "CONCLUIDO" | "ARQUIVADO"): Promise<ResultadoProtocolo<Processo>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const proc = await acharProcesso(ctx.client, ctx.tenantId, processoId);
  if (!proc.ok) return { persistido: false, motivo: proc.motivo };

  const avaliacao = avaliarConclusao(proc.row.status);
  if (!avaliacao.permitido) return { persistido: false, motivo: avaliacao.motivo };

  const { data: row, error } = await ctx.client
    .from("processo")
    .update({ status: novoStatus })
    .eq("tenant_id", ctx.tenantId)
    .eq("id", processoId)
    .select(COLUNAS_PROCESSO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao atualizar processo: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: "processo",
    entidadeId: processoId,
    antes: { status: proc.row.status },
    depois: { status: novoStatus },
  });

  const tramitacoes = await buscarTramitacoes(ctx.client, ctx.tenantId, processoId);
  return { persistido: true, dados: montarProcesso(row as ProcessoRow, tramitacoes, hojeISO()) };
}

export const concluirProcesso = (processoId: string) => finalizarProcesso(processoId, "CONCLUIDO");
export const arquivarProcesso = (processoId: string) => finalizarProcesso(processoId, "ARQUIVADO");

/** Lista/busca processos — ilike em número, assunto ou interessado (indexação e busca, R53). */
export async function buscarProcessos(busca?: string): Promise<ResultadoProtocolo<Processo[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  let query = ctx.client.from("processo").select(COLUNAS_PROCESSO).eq("tenant_id", ctx.tenantId);
  if (busca?.trim()) {
    const termo = `%${busca.trim()}%`;
    query = query.or(`numero_protocolo.ilike.${termo},assunto.ilike.${termo},interessado.ilike.${termo}`);
  }
  const { data, error } = await query.order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const hoje = hojeISO();
  const lista: Processo[] = [];
  for (const row of data as ProcessoRow[]) {
    const tramitacoes = await buscarTramitacoes(ctx.client, ctx.tenantId, row.id);
    lista.push(montarProcesso(row, tramitacoes, hoje));
  }
  return { persistido: true, dados: lista };
}
