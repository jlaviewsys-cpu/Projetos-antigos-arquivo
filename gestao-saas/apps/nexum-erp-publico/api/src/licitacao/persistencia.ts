// api/src/licitacao/persistencia.ts — Persistência de licitação e pregão (R43).
import type { AtaLicitacao, ItemLicitacao, Lance, Licitacao, ResultadoLance, StatusLicitacao } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { avaliarLance, montarAta } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoLicitacao<T> {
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

interface LicitacaoRow {
  id: string;
  numero: string;
  objeto: string;
  modalidade: string;
  status: StatusLicitacao;
  data_abertura: string;
  criado_em: string;
}
const COLUNAS_LICITACAO = "id, numero, objeto, modalidade, status, data_abertura, criado_em";

interface ItemRow {
  id: string;
  descricao: string;
  quantidade: number;
  valor_estimado: number;
}
const paraItem = (r: ItemRow): ItemLicitacao => ({ id: r.id, descricao: r.descricao, quantidade: r.quantidade, valorEstimado: r.valor_estimado });
const COLUNAS_ITEM = "id, descricao, quantidade, valor_estimado";

interface LanceRow {
  id: string;
  item_id: string;
  fornecedor: string;
  valor: number;
  criado_em: string;
}
const paraLance = (r: LanceRow): Lance => ({ id: r.id, itemId: r.item_id, fornecedor: r.fornecedor, valor: r.valor, criadoEm: r.criado_em });
const COLUNAS_LANCE = "id, item_id, fornecedor, valor, criado_em";

async function acharLicitacao(
  client: NonNullable<ReturnType<typeof supabaseAdmin>>,
  tenantId: string,
  numero: string
): Promise<{ ok: true; row: LicitacaoRow } | { ok: false; motivo: string }> {
  const { data, error } = await client.from("licitacao").select(COLUNAS_LICITACAO).eq("tenant_id", tenantId).eq("numero", numero).maybeSingle();
  if (error) return { ok: false, motivo: error.message };
  if (!data) return { ok: false, motivo: "Licitação não encontrada — cadastre uma antes." };
  return { ok: true, row: data as LicitacaoRow };
}

async function buscarItens(client: NonNullable<ReturnType<typeof supabaseAdmin>>, tenantId: string, licitacaoId: string): Promise<ItemLicitacao[]> {
  const { data } = await client.from("item_licitacao").select(COLUNAS_ITEM).eq("tenant_id", tenantId).eq("licitacao_id", licitacaoId);
  return ((data as ItemRow[] | null) ?? []).map(paraItem);
}

/** Cadastra a licitação (edital) com seus itens — nasce em RASCUNHO. */
export async function criarLicitacao(
  numero: string,
  objeto: string,
  modalidade: string,
  dataAbertura: string,
  itens: Array<{ descricao: string; quantidade: number; valorEstimado: number }>
): Promise<ResultadoLicitacao<Licitacao>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  if (itens.length === 0) return { persistido: false, motivo: "Informe ao menos 1 item para a licitação." };

  const { data: licRow, error: erroLic } = await ctx.client
    .from("licitacao")
    .insert({ tenant_id: ctx.tenantId, numero, objeto, modalidade, status: "RASCUNHO", data_abertura: dataAbertura })
    .select(COLUNAS_LICITACAO)
    .single();
  if (erroLic || !licRow) return { persistido: false, motivo: `Falha ao gravar licitação: ${erroLic?.message ?? "sem retorno"}` };

  const { data: itensRows, error: erroItens } = await ctx.client
    .from("item_licitacao")
    .insert(itens.map((i) => ({ tenant_id: ctx.tenantId, licitacao_id: licRow.id, descricao: i.descricao, quantidade: i.quantidade, valor_estimado: i.valorEstimado })))
    .select(COLUNAS_ITEM);
  if (erroItens || !itensRows) {
    return { persistido: false, motivo: `Licitação gravada, mas falhou ao gravar itens: ${erroItens?.message ?? "sem retorno"}` };
  }

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "licitacao",
    entidadeId: licRow.id,
    depois: { ...licRow, itens: itensRows },
  });

  const lic = licRow as LicitacaoRow;
  return {
    persistido: true,
    dados: {
      id: lic.id,
      numero: lic.numero,
      objeto: lic.objeto,
      modalidade: lic.modalidade,
      status: lic.status,
      dataAbertura: lic.data_abertura,
      itens: (itensRows as ItemRow[]).map(paraItem),
      criadoEm: lic.criado_em,
    },
  };
}

async function transicionarStatus(
  numero: string,
  statusEsperado: StatusLicitacao,
  statusNovo: StatusLicitacao
): Promise<ResultadoLicitacao<Licitacao>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  const lic = await acharLicitacao(ctx.client, ctx.tenantId, numero);
  if (!lic.ok) return { persistido: false, motivo: lic.motivo };
  if (lic.row.status !== statusEsperado) {
    return { persistido: false, motivo: `Licitação está em ${lic.row.status} — só é possível ir para ${statusNovo} a partir de ${statusEsperado}.` };
  }

  const { data: row, error } = await ctx.client
    .from("licitacao")
    .update({ status: statusNovo })
    .eq("tenant_id", ctx.tenantId)
    .eq("id", lic.row.id)
    .select(COLUNAS_LICITACAO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao atualizar status: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: "licitacao",
    entidadeId: lic.row.id,
    antes: { status: statusEsperado },
    depois: { status: statusNovo },
  });

  const itens = await buscarItens(ctx.client, ctx.tenantId, lic.row.id);
  const r = row as LicitacaoRow;
  return {
    persistido: true,
    dados: { id: r.id, numero: r.numero, objeto: r.objeto, modalidade: r.modalidade, status: r.status, dataAbertura: r.data_abertura, itens, criadoEm: r.criado_em },
  };
}

/** RASCUNHO → EM_SESSAO — abre a sessão pública de lances. */
export const abrirSessao = (numero: string) => transicionarStatus(numero, "RASCUNHO", "EM_SESSAO");
/** EM_SESSAO → ENCERRADA — fecha a sessão, nenhum lance novo é aceito depois disso. */
export const encerrarSessao = (numero: string) => transicionarStatus(numero, "EM_SESSAO", "ENCERRADA");
/** ENCERRADA → HOMOLOGADA. */
export const homologar = (numero: string) => transicionarStatus(numero, "ENCERRADA", "HOMOLOGADA");
/** HOMOLOGADA → ADJUDICADA. */
export const adjudicar = (numero: string) => transicionarStatus(numero, "HOMOLOGADA", "ADJUDICADA");

/**
 * Registra um lance de um fornecedor num item — só aceito se a licitação
 * estiver EM_SESSAO e o valor for menor que o lance vigente do item
 * (avaliarLance, motor.ts). Lances rejeitados NÃO são gravados.
 */
export async function registrarLance(numeroLicitacao: string, itemId: string, fornecedor: string, valor: number): Promise<ResultadoLicitacao<ResultadoLance>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  const lic = await acharLicitacao(ctx.client, ctx.tenantId, numeroLicitacao);
  if (!lic.ok) return { persistido: false, motivo: lic.motivo };
  if (lic.row.status !== "EM_SESSAO") {
    return { persistido: false, motivo: `Licitação está em ${lic.row.status} — só é possível dar lance com a sessão EM_SESSAO.` };
  }

  const { data: lancesData, error: erroLances } = await ctx.client
    .from("lance")
    .select(COLUNAS_LANCE)
    .eq("tenant_id", ctx.tenantId)
    .eq("item_id", itemId)
    .order("valor", { ascending: true })
    .limit(1);
  if (erroLances) return { persistido: false, motivo: erroLances.message };

  const menorLanceAtual = lancesData && lancesData.length > 0 ? (lancesData[0] as LanceRow).valor : null;
  const resultado = avaliarLance(menorLanceAtual, valor);

  if (!resultado.aceito) {
    return { persistido: true, dados: resultado }; // avaliação bem-sucedida, mas o lance foi rejeitado — não é erro de sistema
  }

  const { data: row, error } = await ctx.client
    .from("lance")
    .insert({ tenant_id: ctx.tenantId, item_id: itemId, fornecedor, valor })
    .select(COLUNAS_LANCE)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar lance: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "lance",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: resultado };
}

/** Lista todas as licitações (com os itens) do tenant. */
export async function listarLicitacoes(): Promise<ResultadoLicitacao<Licitacao[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client.from("licitacao").select(COLUNAS_LICITACAO).eq("tenant_id", ctx.tenantId).order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const licitacoes = data as LicitacaoRow[];
  const lista: Licitacao[] = [];
  for (const l of licitacoes) {
    const itens = await buscarItens(ctx.client, ctx.tenantId, l.id);
    lista.push({ id: l.id, numero: l.numero, objeto: l.objeto, modalidade: l.modalidade, status: l.status, dataAbertura: l.data_abertura, itens, criadoEm: l.criado_em });
  }
  return { persistido: true, dados: lista };
}

/** Monta a ata da licitação — itens, todos os lances e o vencedor de cada um. Evidência do R43. */
export async function obterAta(numero: string): Promise<ResultadoLicitacao<AtaLicitacao>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  const lic = await acharLicitacao(ctx.client, ctx.tenantId, numero);
  if (!lic.ok) return { persistido: false, motivo: lic.motivo };

  const itens = await buscarItens(ctx.client, ctx.tenantId, lic.row.id);
  const itemIds = itens.map((i) => i.id);
  const lancesPorItem: Record<string, Lance[]> = {};
  if (itemIds.length > 0) {
    const { data: lancesData, error: erroLances } = await ctx.client.from("lance").select(COLUNAS_LANCE).eq("tenant_id", ctx.tenantId).in("item_id", itemIds);
    if (erroLances) return { persistido: false, motivo: erroLances.message };
    for (const row of (lancesData as LanceRow[] | null) ?? []) {
      const lance = paraLance(row);
      (lancesPorItem[lance.itemId] ??= []).push(lance);
    }
  }

  const licitacao: Licitacao = {
    id: lic.row.id,
    numero: lic.row.numero,
    objeto: lic.row.objeto,
    modalidade: lic.row.modalidade,
    status: lic.row.status,
    dataAbertura: lic.row.data_abertura,
    itens,
    criadoEm: lic.row.criado_em,
  };

  return { persistido: true, dados: montarAta(licitacao, itens, lancesPorItem) };
}
