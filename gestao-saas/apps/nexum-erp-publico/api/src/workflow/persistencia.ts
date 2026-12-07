// api/src/workflow/persistencia.ts — Persistência do motor de workflow/BPM genérico (R50).
import type { EtapaWorkflow, HistoricoEtapaWorkflow, TipoEntidadeWorkflow, WorkflowDefinicao, WorkflowInstancia } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { avaliarAvanco } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoWorkflow<T> {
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

interface DefinicaoRow {
  id: string;
  nome: string;
  etapas: EtapaWorkflow[];
  criado_em: string;
}
const COLUNAS_DEFINICAO = "id, nome, etapas, criado_em";
const paraDefinicao = (r: DefinicaoRow): WorkflowDefinicao => ({ id: r.id, nome: r.nome, etapas: r.etapas, criadoEm: r.criado_em });

interface InstanciaRow {
  id: string;
  definicao_id: string;
  entidade_tipo: TipoEntidadeWorkflow;
  entidade_id: string;
  detalhes: Record<string, unknown>;
  etapa_atual: number;
  status: "EM_ANDAMENTO" | "APROVADO" | "REJEITADO";
  historico: HistoricoEtapaWorkflow[];
  criado_em: string;
}
const COLUNAS_INSTANCIA = "id, definicao_id, entidade_tipo, entidade_id, detalhes, etapa_atual, status, historico, criado_em";

function paraInstancia(row: InstanciaRow, definicoesPorId: Map<string, DefinicaoRow>): WorkflowInstancia {
  const def = definicoesPorId.get(row.definicao_id);
  const etapas = def?.etapas ?? [];
  return {
    id: row.id,
    definicao: def ? { id: def.id, nome: def.nome, etapas } : { id: row.definicao_id, nome: "Definição não encontrada", etapas: [] },
    entidadeTipo: row.entidade_tipo,
    entidadeId: row.entidade_id,
    detalhes: row.detalhes,
    etapaAtual: row.etapa_atual,
    proximoAprovador: row.status === "EM_ANDAMENTO" ? (etapas[row.etapa_atual]?.aprovador || null) : null,
    status: row.status,
    historico: row.historico,
    criadoEm: row.criado_em,
  };
}

/** Cadastra uma definição de fluxo — etapas em ordem, cada uma com nome e aprovador designado. */
export async function criarDefinicao(nome: string, etapas: EtapaWorkflow[]): Promise<ResultadoWorkflow<WorkflowDefinicao>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  if (etapas.length === 0) return { persistido: false, motivo: "Informe ao menos 1 etapa para o fluxo." };

  const { data: row, error } = await ctx.client
    .from("workflow_definicao")
    .insert({ tenant_id: ctx.tenantId, nome, etapas })
    .select(COLUNAS_DEFINICAO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar definição: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "workflow_definicao",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraDefinicao(row as DefinicaoRow) };
}

/** Lista as definições de fluxo do tenant. */
export async function listarDefinicoes(): Promise<ResultadoWorkflow<WorkflowDefinicao[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };
  const { data, error } = await ctx.client.from("workflow_definicao").select(COLUNAS_DEFINICAO).eq("tenant_id", ctx.tenantId).order("nome");
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data as DefinicaoRow[]).map(paraDefinicao) };
}

/** Instancia um fluxo contra uma entidade de qualquer módulo (referência genérica, como no audit_log). */
export async function iniciarInstancia(
  definicaoId: string,
  entidadeTipo: TipoEntidadeWorkflow,
  entidadeId: string,
  detalhes: Record<string, unknown>
): Promise<ResultadoWorkflow<WorkflowInstancia>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: defRow, error: erroDef } = await ctx.client
    .from("workflow_definicao")
    .select(COLUNAS_DEFINICAO)
    .eq("tenant_id", ctx.tenantId)
    .eq("id", definicaoId)
    .maybeSingle();
  if (erroDef) return { persistido: false, motivo: erroDef.message };
  if (!defRow) return { persistido: false, motivo: "Definição de fluxo não encontrada — cadastre uma antes." };

  const { data: row, error } = await ctx.client
    .from("workflow_instancia")
    .insert({
      tenant_id: ctx.tenantId,
      definicao_id: definicaoId,
      entidade_tipo: entidadeTipo,
      entidade_id: entidadeId,
      detalhes,
      etapa_atual: 0,
      status: "EM_ANDAMENTO",
      historico: [],
    })
    .select(COLUNAS_INSTANCIA)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao iniciar instância: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "workflow_instancia",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  const definicoesPorId = new Map([[defRow.id, defRow as DefinicaoRow]]);
  return { persistido: true, dados: paraInstancia(row as InstanciaRow, definicoesPorId) };
}

/**
 * Decide a etapa atual de uma instância — só persiste se avaliarAvanco (motor.ts) permitir:
 * fluxo precisa estar EM_ANDAMENTO e rejeição exige justificativa. Aprovar avança para a
 * próxima etapa (ou conclui, na última); rejeitar encerra o fluxo inteiro. Decisão bloqueada
 * NÃO grava (mesmo padrão de "bloqueio" do R17/R43/R48).
 */
export async function decidirEtapa(
  instanciaId: string,
  decisorNome: string,
  aprovar: boolean,
  justificativa?: string
): Promise<ResultadoWorkflow<WorkflowInstancia>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: atual, error: erroAtual } = await ctx.client
    .from("workflow_instancia")
    .select(COLUNAS_INSTANCIA)
    .eq("tenant_id", ctx.tenantId)
    .eq("id", instanciaId)
    .maybeSingle();
  if (erroAtual) return { persistido: false, motivo: erroAtual.message };
  if (!atual) return { persistido: false, motivo: "Instância de fluxo não encontrada." };
  const instanciaAtual = atual as InstanciaRow;

  const { data: defRow, error: erroDef } = await ctx.client
    .from("workflow_definicao")
    .select(COLUNAS_DEFINICAO)
    .eq("tenant_id", ctx.tenantId)
    .eq("id", instanciaAtual.definicao_id)
    .maybeSingle();
  if (erroDef) return { persistido: false, motivo: erroDef.message };
  if (!defRow) return { persistido: false, motivo: "Definição de fluxo da instância não foi encontrada." };
  const definicao = defRow as DefinicaoRow;

  const avaliacao = avaliarAvanco(instanciaAtual.status, instanciaAtual.etapa_atual, definicao.etapas.length, aprovar, justificativa);
  if (!avaliacao.permitido) return { persistido: false, motivo: avaliacao.motivo };

  const novoRegistro: HistoricoEtapaWorkflow = {
    etapa: definicao.etapas[instanciaAtual.etapa_atual]?.nome ?? `Etapa ${instanciaAtual.etapa_atual + 1}`,
    etapaIndex: instanciaAtual.etapa_atual,
    decisorNome,
    aprovado: aprovar,
    justificativa: justificativa?.trim() || null,
    decididoEm: new Date().toISOString(),
  };

  const { data: row, error } = await ctx.client
    .from("workflow_instancia")
    .update({ etapa_atual: avaliacao.novaEtapaAtual, status: avaliacao.novoStatus, historico: [...instanciaAtual.historico, novoRegistro] })
    .eq("tenant_id", ctx.tenantId)
    .eq("id", instanciaId)
    .select(COLUNAS_INSTANCIA)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar decisão: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: "workflow_instancia",
    entidadeId: instanciaId,
    antes: { etapa_atual: instanciaAtual.etapa_atual, status: instanciaAtual.status },
    depois: row as unknown as Record<string, unknown>,
  });

  const definicoesPorId = new Map([[definicao.id, definicao]]);
  return { persistido: true, dados: paraInstancia(row as InstanciaRow, definicoesPorId) };
}

/** Lista todas as instâncias do tenant, com a definição embutida, mais recentes primeiro. */
export async function listarInstancias(): Promise<ResultadoWorkflow<WorkflowInstancia[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client
    .from("workflow_instancia")
    .select(COLUNAS_INSTANCIA)
    .eq("tenant_id", ctx.tenantId)
    .order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const rows = data as InstanciaRow[];
  const idsDefinicoes = [...new Set(rows.map((r) => r.definicao_id))];
  const definicoesPorId = new Map<string, DefinicaoRow>();
  if (idsDefinicoes.length > 0) {
    const { data: defs } = await ctx.client.from("workflow_definicao").select(COLUNAS_DEFINICAO).eq("tenant_id", ctx.tenantId).in("id", idsDefinicoes);
    for (const d of (defs as DefinicaoRow[] | null) ?? []) definicoesPorId.set(d.id, d);
  }

  return { persistido: true, dados: rows.map((r) => paraInstancia(r, definicoesPorId)) };
}
