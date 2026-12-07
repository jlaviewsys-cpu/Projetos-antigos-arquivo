// api/src/autoatendimento/persistencia.ts — Persistência do portal de autoatendimento (R48).
import type { EmpregadoResumo, SolicitacaoAutoatendimento, TipoSolicitacaoAutoatendimento } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { avaliarDecisao } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoAutoatendimento<T> {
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

interface SolicitacaoRow {
  id: string;
  empregado_id: string;
  tipo: TipoSolicitacaoAutoatendimento;
  descricao: string;
  status: "PENDENTE" | "APROVADA" | "REJEITADA";
  decisor_id: string | null;
  justificativa_decisao: string | null;
  criado_em: string;
  decidido_em: string | null;
}
const COLUNAS_SOLICITACAO = "id, empregado_id, tipo, descricao, status, decisor_id, justificativa_decisao, criado_em, decidido_em";

/** Lista os empregados do tenant — usado para popular "solicitante" e "decisor" nas telas (sem Auth ainda, ver R32/R33). */
export async function listarEmpregados(): Promise<ResultadoAutoatendimento<EmpregadoResumo[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };
  const { data, error } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).order("nome");
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data ?? []) as EmpregadoResumo[] };
}

function montarSolicitacao(row: SolicitacaoRow, empregadosPorId: Map<string, EmpregadoResumo>): SolicitacaoAutoatendimento {
  const empregado = empregadosPorId.get(row.empregado_id) ?? { id: row.empregado_id, matricula: "?", nome: "Empregado não encontrado" };
  const decisor = row.decisor_id ? empregadosPorId.get(row.decisor_id) ?? { id: row.decisor_id, matricula: "?", nome: "Empregado não encontrado" } : null;
  return {
    id: row.id,
    empregado,
    tipo: row.tipo,
    descricao: row.descricao,
    status: row.status,
    decisor,
    justificativaDecisao: row.justificativa_decisao,
    criadoEm: row.criado_em,
    decididoEm: row.decidido_em,
  };
}

async function buscarEmpregadosPorId(
  client: NonNullable<ReturnType<typeof supabaseAdmin>>,
  tenantId: string,
  ids: string[]
): Promise<Map<string, EmpregadoResumo>> {
  const unicos = [...new Set(ids)];
  if (unicos.length === 0) return new Map();
  const { data } = await client.from("empregado").select("id, matricula, nome").eq("tenant_id", tenantId).in("id", unicos);
  const mapa = new Map<string, EmpregadoResumo>();
  for (const e of (data as EmpregadoResumo[] | null) ?? []) mapa.set(e.id, e);
  return mapa;
}

/** Colaborador registra uma solicitação — nasce PENDENTE, aguardando decisão de outro empregado. */
export async function criarSolicitacao(
  empregadoId: string,
  tipo: TipoSolicitacaoAutoatendimento,
  descricao: string
): Promise<ResultadoAutoatendimento<SolicitacaoAutoatendimento>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: row, error } = await ctx.client
    .from("solicitacao_autoatendimento")
    .insert({ tenant_id: ctx.tenantId, empregado_id: empregadoId, tipo, descricao, status: "PENDENTE" })
    .select(COLUNAS_SOLICITACAO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar solicitação: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "solicitacao_autoatendimento",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  const empregados = await buscarEmpregadosPorId(ctx.client, ctx.tenantId, [empregadoId]);
  return { persistido: true, dados: montarSolicitacao(row as SolicitacaoRow, empregados) };
}

/**
 * Um gestor decide (aprova ou rejeita) — só persiste se avaliarDecisao (motor.ts)
 * permitir: segregação de funções (decisor ≠ solicitante) e justificativa obrigatória
 * em rejeição. Decisão bloqueada NÃO grava (mesmo padrão de "bloqueio" do R17/R43).
 */
export async function decidirSolicitacao(
  solicitacaoId: string,
  decisorId: string,
  aprovar: boolean,
  justificativa?: string
): Promise<ResultadoAutoatendimento<SolicitacaoAutoatendimento>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: atual, error: erroAtual } = await ctx.client
    .from("solicitacao_autoatendimento")
    .select(COLUNAS_SOLICITACAO)
    .eq("tenant_id", ctx.tenantId)
    .eq("id", solicitacaoId)
    .maybeSingle();
  if (erroAtual) return { persistido: false, motivo: erroAtual.message };
  if (!atual) return { persistido: false, motivo: "Solicitação não encontrada." };
  const solicitacaoAtual = atual as SolicitacaoRow;
  if (solicitacaoAtual.status !== "PENDENTE") {
    return { persistido: false, motivo: `Solicitação já está ${solicitacaoAtual.status} — não pode ser decidida de novo.` };
  }

  const avaliacao = avaliarDecisao(solicitacaoAtual.empregado_id, decisorId, aprovar, justificativa);
  if (!avaliacao.permitido) return { persistido: false, motivo: avaliacao.motivo };

  const { data: row, error } = await ctx.client
    .from("solicitacao_autoatendimento")
    .update({
      status: aprovar ? "APROVADA" : "REJEITADA",
      decisor_id: decisorId,
      justificativa_decisao: justificativa?.trim() || null,
      decidido_em: new Date().toISOString(),
    })
    .eq("tenant_id", ctx.tenantId)
    .eq("id", solicitacaoId)
    .select(COLUNAS_SOLICITACAO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar decisão: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: "solicitacao_autoatendimento",
    entidadeId: solicitacaoId,
    antes: { status: solicitacaoAtual.status },
    depois: row as unknown as Record<string, unknown>,
  });

  const empregados = await buscarEmpregadosPorId(ctx.client, ctx.tenantId, [solicitacaoAtual.empregado_id, decisorId]);
  return { persistido: true, dados: montarSolicitacao(row as SolicitacaoRow, empregados) };
}

/** Lista todas as solicitações do tenant, mais recentes primeiro. */
export async function listarSolicitacoes(): Promise<ResultadoAutoatendimento<SolicitacaoAutoatendimento[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client
    .from("solicitacao_autoatendimento")
    .select(COLUNAS_SOLICITACAO)
    .eq("tenant_id", ctx.tenantId)
    .order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const rows = data as SolicitacaoRow[];
  const idsEmpregados = rows.flatMap((r) => [r.empregado_id, r.decisor_id].filter((v): v is string => !!v));
  const empregados = await buscarEmpregadosPorId(ctx.client, ctx.tenantId, idsEmpregados);

  const lista = rows.map((row) => montarSolicitacao(row, empregados));
  return { persistido: true, dados: lista };
}
