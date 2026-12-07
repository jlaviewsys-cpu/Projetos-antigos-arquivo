// api/src/recrutamento/persistencia.ts — Persistência de recrutamento e seleção (R44).
import type { Candidatura, StatusCandidatura, StatusVaga, Vaga } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { avaliarTransicaoCandidatura } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoRecrutamento<T> {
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

interface VagaRow {
  id: string;
  titulo: string;
  requisitos: string;
  atribuicoes: string;
  numero_vagas: number;
  status: StatusVaga;
  criado_em: string;
}
const COLUNAS_VAGA = "id, titulo, requisitos, atribuicoes, numero_vagas, status, criado_em";
const paraVaga = (r: VagaRow): Vaga => ({
  id: r.id,
  titulo: r.titulo,
  requisitos: r.requisitos,
  atribuicoes: r.atribuicoes,
  numeroVagas: r.numero_vagas,
  status: r.status,
  criadoEm: r.criado_em,
});

interface CandidaturaRow {
  id: string;
  vaga_id: string;
  nome_candidato: string;
  contato: string;
  status: StatusCandidatura;
  motivo_decisao: string | null;
  criado_em: string;
}
const COLUNAS_CANDIDATURA = "id, vaga_id, nome_candidato, contato, status, motivo_decisao, criado_em";

function paraCandidatura(row: CandidaturaRow, vagasPorId: Map<string, VagaRow>): Candidatura {
  const vaga = vagasPorId.get(row.vaga_id);
  return {
    id: row.id,
    vaga: vaga ? { id: vaga.id, titulo: vaga.titulo } : { id: row.vaga_id, titulo: "Vaga não encontrada" },
    nomeCandidato: row.nome_candidato,
    contato: row.contato,
    status: row.status,
    motivoDecisao: row.motivo_decisao,
    criadoEm: row.criado_em,
  };
}

/** Abre uma vaga — nasce ABERTA. */
export async function criarVaga(titulo: string, requisitos: string, atribuicoes: string, numeroVagas: number): Promise<ResultadoRecrutamento<Vaga>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: row, error } = await ctx.client
    .from("vaga")
    .insert({ tenant_id: ctx.tenantId, titulo, requisitos, atribuicoes, numero_vagas: numeroVagas, status: "ABERTA" })
    .select(COLUNAS_VAGA)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar vaga: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "vaga",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraVaga(row as VagaRow) };
}

/** Lista as vagas do tenant. */
export async function listarVagas(): Promise<ResultadoRecrutamento<Vaga[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };
  const { data, error } = await ctx.client.from("vaga").select(COLUNAS_VAGA).eq("tenant_id", ctx.tenantId).order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data as VagaRow[]).map(paraVaga) };
}

/** Encerra uma vaga — não bloqueia candidaturas já em andamento, só impede novas inscrições (validado na rota). */
export async function encerrarVaga(vagaId: string): Promise<ResultadoRecrutamento<Vaga>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: row, error } = await ctx.client
    .from("vaga")
    .update({ status: "ENCERRADA" })
    .eq("tenant_id", ctx.tenantId)
    .eq("id", vagaId)
    .select(COLUNAS_VAGA)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao encerrar vaga: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: "vaga",
    entidadeId: vagaId,
    antes: { status: "ABERTA" },
    depois: { status: "ENCERRADA" },
  });

  return { persistido: true, dados: paraVaga(row as VagaRow) };
}

/** Inscreve um candidato numa vaga — só se a vaga estiver ABERTA. */
export async function inscreverCandidato(vagaId: string, nomeCandidato: string, contato: string): Promise<ResultadoRecrutamento<Candidatura>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: vagaRow, error: erroVaga } = await ctx.client.from("vaga").select(COLUNAS_VAGA).eq("tenant_id", ctx.tenantId).eq("id", vagaId).maybeSingle();
  if (erroVaga) return { persistido: false, motivo: erroVaga.message };
  if (!vagaRow) return { persistido: false, motivo: "Vaga não encontrada." };
  if ((vagaRow as VagaRow).status !== "ABERTA") return { persistido: false, motivo: "Vaga está ENCERRADA — não aceita novas inscrições." };

  const { data: row, error } = await ctx.client
    .from("candidatura")
    .insert({ tenant_id: ctx.tenantId, vaga_id: vagaId, nome_candidato: nomeCandidato, contato, status: "INSCRITO" })
    .select(COLUNAS_CANDIDATURA)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar candidatura: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "candidatura",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  const vagasPorId = new Map([[vagaId, vagaRow as VagaRow]]);
  return { persistido: true, dados: paraCandidatura(row as CandidaturaRow, vagasPorId) };
}

/**
 * Move a candidatura para o próximo status do fluxo — só persiste se avaliarTransicaoCandidatura
 * (motor.ts) permitir: transição válida na máquina de estados, e motivo obrigatório em decisões
 * negativas. Transição bloqueada NÃO grava (mesmo padrão de "bloqueio" do R17/R43/R48/R53).
 */
export async function decidirCandidatura(candidaturaId: string, statusNovo: StatusCandidatura, motivo: string | undefined): Promise<ResultadoRecrutamento<Candidatura>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: atual, error: erroAtual } = await ctx.client.from("candidatura").select(COLUNAS_CANDIDATURA).eq("tenant_id", ctx.tenantId).eq("id", candidaturaId).maybeSingle();
  if (erroAtual) return { persistido: false, motivo: erroAtual.message };
  if (!atual) return { persistido: false, motivo: "Candidatura não encontrada." };
  const candidaturaAtual = atual as CandidaturaRow;

  const avaliacao = avaliarTransicaoCandidatura(candidaturaAtual.status, statusNovo, motivo);
  if (!avaliacao.permitido) return { persistido: false, motivo: avaliacao.motivo };

  const { data: row, error } = await ctx.client
    .from("candidatura")
    .update({ status: statusNovo, motivo_decisao: motivo?.trim() || null })
    .eq("tenant_id", ctx.tenantId)
    .eq("id", candidaturaId)
    .select(COLUNAS_CANDIDATURA)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar decisão: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: "candidatura",
    entidadeId: candidaturaId,
    antes: { status: candidaturaAtual.status },
    depois: { status: statusNovo, motivo },
  });

  const { data: vagaRow } = await ctx.client.from("vaga").select(COLUNAS_VAGA).eq("tenant_id", ctx.tenantId).eq("id", candidaturaAtual.vaga_id).maybeSingle();
  const vagasPorId = new Map(vagaRow ? [[candidaturaAtual.vaga_id, vagaRow as VagaRow]] : []);
  return { persistido: true, dados: paraCandidatura(row as CandidaturaRow, vagasPorId) };
}

/** Lista candidaturas do tenant, opcionalmente filtradas por vaga. */
export async function listarCandidaturas(vagaId?: string): Promise<ResultadoRecrutamento<Candidatura[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  let query = ctx.client.from("candidatura").select(COLUNAS_CANDIDATURA).eq("tenant_id", ctx.tenantId);
  if (vagaId) query = query.eq("vaga_id", vagaId);
  const { data, error } = await query.order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const rows = data as CandidaturaRow[];
  const idsVagas = [...new Set(rows.map((r) => r.vaga_id))];
  const vagasPorId = new Map<string, VagaRow>();
  if (idsVagas.length > 0) {
    const { data: vagas } = await ctx.client.from("vaga").select(COLUNAS_VAGA).eq("tenant_id", ctx.tenantId).in("id", idsVagas);
    for (const v of (vagas as VagaRow[] | null) ?? []) vagasPorId.set(v.id, v);
  }

  return { persistido: true, dados: rows.map((r) => paraCandidatura(r, vagasPorId)) };
}
