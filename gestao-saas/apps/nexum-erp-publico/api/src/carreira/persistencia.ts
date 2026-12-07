// api/src/carreira/persistencia.ts — Persistência de carreira e mobilidade interna (R45).
import type { EmpregadoResumo, MovimentacaoCarreira, NivelCarreira, PlanoCarreira, PosicaoCarreira, TipoMovimentacaoCarreira } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { avaliarElegibilidadeProgressao, calcularMesesNoNivel } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoCarreira<T> {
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

interface PlanoRow {
  id: string;
  cargo: string;
  niveis: NivelCarreira[];
  criado_em: string;
}
const COLUNAS_PLANO = "id, cargo, niveis, criado_em";
const paraPlano = (r: PlanoRow): PlanoCarreira => ({ id: r.id, cargo: r.cargo, niveis: r.niveis, criadoEm: r.criado_em });

interface PosicaoRow {
  id: string;
  empregado_id: string;
  plano_id: string;
  nivel_atual_index: number;
  data_inicio_nivel: string;
  setor_atual: string;
}
const COLUNAS_POSICAO = "id, empregado_id, plano_id, nivel_atual_index, data_inicio_nivel, setor_atual";

interface MovimentacaoRow {
  id: string;
  empregado_id: string;
  tipo: TipoMovimentacaoCarreira;
  nivel_anterior_index: number | null;
  nivel_novo_index: number | null;
  setor_anterior: string | null;
  setor_novo: string | null;
  motivo: string | null;
  ocorrido_em: string;
}
const COLUNAS_MOVIMENTACAO = "id, empregado_id, tipo, nivel_anterior_index, nivel_novo_index, setor_anterior, setor_novo, motivo, ocorrido_em";
const paraMovimentacao = (r: MovimentacaoRow): MovimentacaoCarreira => ({
  id: r.id,
  tipo: r.tipo,
  nivelAnteriorIndex: r.nivel_anterior_index,
  nivelNovoIndex: r.nivel_novo_index,
  setorAnterior: r.setor_anterior,
  setorNovo: r.setor_novo,
  motivo: r.motivo,
  ocorridoEm: r.ocorrido_em,
});

const hojeISO = () => new Date().toISOString().slice(0, 10);

/** Cadastra um plano de carreira — níveis em ordem, cada um com faixa salarial e tempo mínimo de permanência. */
export async function criarPlanoCarreira(cargo: string, niveis: NivelCarreira[]): Promise<ResultadoCarreira<PlanoCarreira>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  if (niveis.length === 0) return { persistido: false, motivo: "Informe ao menos 1 nível para o plano de carreira." };

  const { data: row, error } = await ctx.client
    .from("plano_carreira")
    .insert({ tenant_id: ctx.tenantId, cargo, niveis })
    .select(COLUNAS_PLANO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar plano: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "plano_carreira",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraPlano(row as PlanoRow) };
}

/** Lista os planos de carreira do tenant. */
export async function listarPlanosCarreira(): Promise<ResultadoCarreira<PlanoCarreira[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };
  const { data, error } = await ctx.client.from("plano_carreira").select(COLUNAS_PLANO).eq("tenant_id", ctx.tenantId).order("cargo");
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data as PlanoRow[]).map(paraPlano) };
}

async function buscarMovimentacoes(client: NonNullable<ReturnType<typeof supabaseAdmin>>, tenantId: string, empregadoId: string): Promise<MovimentacaoCarreira[]> {
  const { data } = await client.from("movimentacao_carreira").select(COLUNAS_MOVIMENTACAO).eq("tenant_id", tenantId).eq("empregado_id", empregadoId).order("ocorrido_em", { ascending: false });
  return ((data as MovimentacaoRow[] | null) ?? []).map(paraMovimentacao);
}

function montarPosicao(row: PosicaoRow, plano: PlanoRow, empregado: EmpregadoResumo, movimentacoes: MovimentacaoCarreira[]): PosicaoCarreira {
  const mesesNoNivel = calcularMesesNoNivel(row.data_inicio_nivel, hojeISO());
  const existeProximoNivel = row.nivel_atual_index + 1 < plano.niveis.length;
  const nivelAtual = plano.niveis[row.nivel_atual_index];
  const avaliacao = avaliarElegibilidadeProgressao(mesesNoNivel, nivelAtual?.tempoMinimoMeses ?? 0, existeProximoNivel);
  return {
    id: row.id,
    empregado,
    plano: { id: plano.id, cargo: plano.cargo, niveis: plano.niveis },
    nivelAtualIndex: row.nivel_atual_index,
    dataInicioNivel: row.data_inicio_nivel,
    setorAtual: row.setor_atual,
    mesesNoNivel,
    elegivelProgressao: avaliacao.elegivel,
    motivoElegibilidade: avaliacao.motivo,
    movimentacoes,
  };
}

/** Posiciona um empregado num plano de carreira — ponto de entrada, sempre no nível 0. */
export async function posicionarEmpregado(empregadoId: string, planoId: string, setorAtual: string, dataInicioNivel: string): Promise<ResultadoCarreira<PosicaoCarreira>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: planoRow, error: erroPlano } = await ctx.client.from("plano_carreira").select(COLUNAS_PLANO).eq("tenant_id", ctx.tenantId).eq("id", planoId).maybeSingle();
  if (erroPlano) return { persistido: false, motivo: erroPlano.message };
  if (!planoRow) return { persistido: false, motivo: "Plano de carreira não encontrado." };

  const { data: empregadoRow, error: erroEmpregado } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).eq("id", empregadoId).maybeSingle();
  if (erroEmpregado) return { persistido: false, motivo: erroEmpregado.message };
  if (!empregadoRow) return { persistido: false, motivo: "Empregado não encontrado." };

  const { data: row, error } = await ctx.client
    .from("posicao_carreira")
    .insert({ tenant_id: ctx.tenantId, empregado_id: empregadoId, plano_id: planoId, nivel_atual_index: 0, data_inicio_nivel: dataInicioNivel, setor_atual: setorAtual })
    .select(COLUNAS_POSICAO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao posicionar empregado: ${error?.message ?? "sem retorno"} (já existe posição para este empregado?)` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "posicao_carreira",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: montarPosicao(row as PosicaoRow, planoRow as PlanoRow, empregadoRow as EmpregadoResumo, []) };
}

/** Lista as posições de carreira do tenant, com elegibilidade de progressão calculada na hora. */
export async function listarPosicoes(): Promise<ResultadoCarreira<PosicaoCarreira[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client.from("posicao_carreira").select(COLUNAS_POSICAO).eq("tenant_id", ctx.tenantId);
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  const rows = data as PosicaoRow[];
  if (rows.length === 0) return { persistido: true, dados: [] };

  const idsPlanos = [...new Set(rows.map((r) => r.plano_id))];
  const idsEmpregados = [...new Set(rows.map((r) => r.empregado_id))];
  const { data: planos } = await ctx.client.from("plano_carreira").select(COLUNAS_PLANO).eq("tenant_id", ctx.tenantId).in("id", idsPlanos);
  const { data: empregados } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).in("id", idsEmpregados);
  const planosPorId = new Map(((planos as PlanoRow[] | null) ?? []).map((p) => [p.id, p]));
  const empregadosPorId = new Map(((empregados as EmpregadoResumo[] | null) ?? []).map((e) => [e.id, e]));

  const lista: PosicaoCarreira[] = [];
  for (const row of rows) {
    const plano = planosPorId.get(row.plano_id);
    const empregado = empregadosPorId.get(row.empregado_id);
    if (!plano || !empregado) continue;
    const movimentacoes = await buscarMovimentacoes(ctx.client, ctx.tenantId, row.empregado_id);
    lista.push(montarPosicao(row, plano, empregado, movimentacoes));
  }
  return { persistido: true, dados: lista };
}

/**
 * Progride o empregado para o próximo nível do plano — só persiste se
 * avaliarElegibilidadeProgressao (motor.ts) permitir: tempo mínimo cumprido e existe próximo
 * nível. Progressão bloqueada NÃO grava (mesmo padrão de "bloqueio" das demais verticais).
 */
export async function progredirNivel(empregadoId: string): Promise<ResultadoCarreira<PosicaoCarreira>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: posRow, error: erroPos } = await ctx.client.from("posicao_carreira").select(COLUNAS_POSICAO).eq("tenant_id", ctx.tenantId).eq("empregado_id", empregadoId).maybeSingle();
  if (erroPos) return { persistido: false, motivo: erroPos.message };
  if (!posRow) return { persistido: false, motivo: "Empregado não está posicionado em nenhum plano de carreira." };
  const posicao = posRow as PosicaoRow;

  const { data: planoRow, error: erroPlano } = await ctx.client.from("plano_carreira").select(COLUNAS_PLANO).eq("tenant_id", ctx.tenantId).eq("id", posicao.plano_id).maybeSingle();
  if (erroPlano) return { persistido: false, motivo: erroPlano.message };
  if (!planoRow) return { persistido: false, motivo: "Plano de carreira não encontrado." };
  const plano = planoRow as PlanoRow;

  const mesesNoNivel = calcularMesesNoNivel(posicao.data_inicio_nivel, hojeISO());
  const existeProximoNivel = posicao.nivel_atual_index + 1 < plano.niveis.length;
  const nivelAtual = plano.niveis[posicao.nivel_atual_index];
  const avaliacao = avaliarElegibilidadeProgressao(mesesNoNivel, nivelAtual?.tempoMinimoMeses ?? 0, existeProximoNivel);
  if (!avaliacao.elegivel) return { persistido: false, motivo: avaliacao.motivo };

  const novoNivelIndex = posicao.nivel_atual_index + 1;
  const { data: row, error } = await ctx.client
    .from("posicao_carreira")
    .update({ nivel_atual_index: novoNivelIndex, data_inicio_nivel: hojeISO() })
    .eq("tenant_id", ctx.tenantId)
    .eq("empregado_id", empregadoId)
    .select(COLUNAS_POSICAO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao progredir: ${error?.message ?? "sem retorno"}` };

  await ctx.client.from("movimentacao_carreira").insert({
    tenant_id: ctx.tenantId,
    empregado_id: empregadoId,
    tipo: "PROGRESSAO",
    nivel_anterior_index: posicao.nivel_atual_index,
    nivel_novo_index: novoNivelIndex,
    motivo: avaliacao.motivo,
  });

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: "posicao_carreira",
    entidadeId: row.id,
    antes: { nivel_atual_index: posicao.nivel_atual_index },
    depois: { nivel_atual_index: novoNivelIndex },
  });

  const { data: empregadoRow } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).eq("id", empregadoId).maybeSingle();
  const movimentacoes = await buscarMovimentacoes(ctx.client, ctx.tenantId, empregadoId);
  return { persistido: true, dados: montarPosicao(row as PosicaoRow, plano, empregadoRow as EmpregadoResumo, movimentacoes) };
}

/** Registra mobilidade (troca de setor) — não mexe em nível/salário. */
export async function registrarMobilidade(empregadoId: string, setorNovo: string, motivo: string): Promise<ResultadoCarreira<PosicaoCarreira>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: posRow, error: erroPos } = await ctx.client.from("posicao_carreira").select(COLUNAS_POSICAO).eq("tenant_id", ctx.tenantId).eq("empregado_id", empregadoId).maybeSingle();
  if (erroPos) return { persistido: false, motivo: erroPos.message };
  if (!posRow) return { persistido: false, motivo: "Empregado não está posicionado em nenhum plano de carreira." };
  const posicao = posRow as PosicaoRow;

  const { data: row, error } = await ctx.client
    .from("posicao_carreira")
    .update({ setor_atual: setorNovo })
    .eq("tenant_id", ctx.tenantId)
    .eq("empregado_id", empregadoId)
    .select(COLUNAS_POSICAO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao registrar mobilidade: ${error?.message ?? "sem retorno"}` };

  await ctx.client.from("movimentacao_carreira").insert({
    tenant_id: ctx.tenantId,
    empregado_id: empregadoId,
    tipo: "MOBILIDADE",
    setor_anterior: posicao.setor_atual,
    setor_novo: setorNovo,
    motivo,
  });

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: "posicao_carreira",
    entidadeId: row.id,
    antes: { setor_atual: posicao.setor_atual },
    depois: { setor_atual: setorNovo, motivo },
  });

  const { data: planoRow } = await ctx.client.from("plano_carreira").select(COLUNAS_PLANO).eq("tenant_id", ctx.tenantId).eq("id", posicao.plano_id).maybeSingle();
  const { data: empregadoRow } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).eq("id", empregadoId).maybeSingle();
  const movimentacoes = await buscarMovimentacoes(ctx.client, ctx.tenantId, empregadoId);
  return { persistido: true, dados: montarPosicao(row as PosicaoRow, planoRow as PlanoRow, empregadoRow as EmpregadoResumo, movimentacoes) };
}
