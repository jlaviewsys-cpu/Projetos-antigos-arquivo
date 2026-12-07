// api/src/orcamento/persistencia.ts — Persistência do cenário orçamentário (R16).
// Segue o mesmo padrão dos demais módulos: best-effort onde faz sentido (leitura),
// não-best-effort onde a escrita é o próprio requisito (grava + audit_log, ou nada).
import type { CentroCusto, LancamentoRealizado, OrcamentoAnual, RelatorioOrcamentario, SolicitacaoCompra, StatusSolicitacaoCompra } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { calcularRelatorioOrcamentario, verificarSaldoOrcamentario } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoOrcamento<T> {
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

interface CentroCustoRow {
  id: string;
  codigo: string;
  nome: string;
}
const paraCentroCusto = (r: CentroCustoRow): CentroCusto => ({ id: r.id, codigo: r.codigo, nome: r.nome });

/** Cadastra (ou atualiza o nome de) um centro de custo. */
export async function criarCentroCusto(codigo: string, nome: string): Promise<ResultadoOrcamento<CentroCusto>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: row, error } = await ctx.client
    .from("centro_custo")
    .upsert({ tenant_id: ctx.tenantId, codigo, nome }, { onConflict: "tenant_id,codigo" })
    .select("id, codigo, nome")
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar centro de custo: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "centro_custo",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraCentroCusto(row as CentroCustoRow) };
}

/** Lista todos os centros de custo do tenant. */
export async function listarCentrosCusto(): Promise<ResultadoOrcamento<CentroCusto[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client.from("centro_custo").select("id, codigo, nome").eq("tenant_id", ctx.tenantId).order("codigo");
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data as CentroCustoRow[]).map(paraCentroCusto) };
}

async function acharCentroCusto(
  client: NonNullable<ReturnType<typeof supabaseAdmin>>,
  tenantId: string,
  codigo: string
): Promise<{ ok: true; id: string; nome: string } | { ok: false; motivo: string }> {
  const { data, error } = await client.from("centro_custo").select("id, nome").eq("tenant_id", tenantId).eq("codigo", codigo).maybeSingle();
  if (error) return { ok: false, motivo: error.message };
  if (!data) return { ok: false, motivo: "Centro de custo não encontrado — cadastre um antes." };
  const row = data as { id: string; nome: string };
  return { ok: true, id: row.id, nome: row.nome };
}

/** Define (ou substitui) o orçamento anual de um centro de custo para um exercício. */
export async function definirOrcamentoAnual(
  centroCustoCodigo: string,
  exercicio: number,
  valorOrcadoAnual: number
): Promise<ResultadoOrcamento<OrcamentoAnual>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  const centro = await acharCentroCusto(ctx.client, ctx.tenantId, centroCustoCodigo);
  if (!centro.ok) return { persistido: false, motivo: centro.motivo };

  const { data: row, error } = await ctx.client
    .from("orcamento_anual")
    .upsert(
      { tenant_id: ctx.tenantId, centro_custo_id: centro.id, exercicio, valor_orcado_anual: valorOrcadoAnual },
      { onConflict: "tenant_id,centro_custo_id,exercicio" }
    )
    .select("id, exercicio, valor_orcado_anual, criado_em")
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar orçamento: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "orcamento_anual",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return {
    persistido: true,
    dados: {
      id: row.id as string,
      centroCusto: { id: centro.id, codigo: centroCustoCodigo, nome: centro.nome },
      exercicio: row.exercicio as number,
      valorOrcadoAnual: row.valor_orcado_anual as number,
      criadoEm: row.criado_em as string,
    },
  };
}

/** Registra um lançamento de execução orçamentária (gasto real) num mês. */
export async function registrarLancamentoRealizado(
  centroCustoCodigo: string,
  competencia: string,
  valor: number,
  descricao: string
): Promise<ResultadoOrcamento<LancamentoRealizado>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  const centro = await acharCentroCusto(ctx.client, ctx.tenantId, centroCustoCodigo);
  if (!centro.ok) return { persistido: false, motivo: centro.motivo };

  const { data: row, error } = await ctx.client
    .from("lancamento_realizado")
    .insert({ tenant_id: ctx.tenantId, centro_custo_id: centro.id, competencia, valor, descricao })
    .select("id, centro_custo_id, competencia, valor, descricao, criado_em")
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar lançamento: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "lancamento_realizado",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return {
    persistido: true,
    dados: {
      id: row.id as string,
      centroCustoId: row.centro_custo_id as string,
      competencia: row.competencia as string,
      valor: row.valor as number,
      descricao: row.descricao as string,
      criadoEm: row.criado_em as string,
    },
  };
}

/**
 * Gera o relatório comparativo Orçado × Realizado × Previsto (evidência do
 * R16): busca o orçamento anual e os lançamentos do centro de custo/exercício
 * e aplica calcularRelatorioOrcamentario (motor.ts) com o índice informado.
 */
export async function gerarRelatorioOrcamentario(
  centroCustoCodigo: string,
  exercicio: number,
  competenciaReferencia: string,
  indice: number
): Promise<ResultadoOrcamento<RelatorioOrcamentario>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  const centro = await acharCentroCusto(ctx.client, ctx.tenantId, centroCustoCodigo);
  if (!centro.ok) return { persistido: false, motivo: centro.motivo };

  const { data: orcamentoRow, error: erroOrcamento } = await ctx.client
    .from("orcamento_anual")
    .select("valor_orcado_anual")
    .eq("tenant_id", ctx.tenantId)
    .eq("centro_custo_id", centro.id)
    .eq("exercicio", exercicio)
    .maybeSingle();
  if (erroOrcamento) return { persistido: false, motivo: erroOrcamento.message };
  if (!orcamentoRow) {
    return { persistido: false, motivo: `Nenhum orçamento definido para ${centroCustoCodigo}/${exercicio} — defina o orçamento anual antes.` };
  }

  const { data: lancamentosData, error: erroLancamentos } = await ctx.client
    .from("lancamento_realizado")
    .select("competencia, valor")
    .eq("tenant_id", ctx.tenantId)
    .eq("centro_custo_id", centro.id)
    .like("competencia", `${exercicio}-%`);
  if (erroLancamentos) return { persistido: false, motivo: erroLancamentos.message };

  const realizados = lancamentosData as Array<{ competencia: string; valor: number }>;
  const { linhas, totalOrcado, totalRealizado, totalPrevisto } = calcularRelatorioOrcamentario(
    orcamentoRow.valor_orcado_anual as number,
    exercicio,
    competenciaReferencia,
    indice,
    realizados
  );

  return {
    persistido: true,
    dados: {
      centroCusto: { id: centro.id, codigo: centroCustoCodigo, nome: centro.nome },
      exercicio,
      competenciaReferencia,
      indice,
      linhas,
      totalOrcado,
      totalRealizado,
      totalPrevisto,
    },
  };
}

// ---------------------------------------------------------------------
// R17 — Bloqueio/reserva orçamentária + workflow de aprovação. Consome o
// centro de custo e o orçamento anual do R16: o saldo disponível é
// orçado − realizado − reservado (solicitações PENDENTE/APROVADA).
// ---------------------------------------------------------------------

interface SolicitacaoRow {
  id: string;
  centro_custo_id: string;
  exercicio: number;
  valor: number;
  descricao: string;
  status: StatusSolicitacaoCompra;
  motivo: string;
  saldo_disponivel_no_momento: number;
  criado_em: string;
  decidido_em: string | null;
}

const paraSolicitacao = (s: SolicitacaoRow, centro: CentroCusto): SolicitacaoCompra => ({
  id: s.id,
  centroCusto: centro,
  exercicio: s.exercicio,
  valor: s.valor,
  descricao: s.descricao,
  status: s.status,
  motivo: s.motivo,
  saldoDisponivelNoMomento: s.saldo_disponivel_no_momento,
  criadoEm: s.criado_em,
  decididoEm: s.decidido_em ?? undefined,
});

const COLUNAS_SOLICITACAO = "id, centro_custo_id, exercicio, valor, descricao, status, motivo, saldo_disponivel_no_momento, criado_em, decidido_em";

/** Soma o realizado e o reservado (PENDENTE/APROVADA) do centro de custo no exercício. */
async function calcularTotaisConsumidos(
  client: NonNullable<ReturnType<typeof supabaseAdmin>>,
  tenantId: string,
  centroCustoId: string,
  exercicio: number
): Promise<{ ok: true; totalRealizado: number; totalReservado: number } | { ok: false; motivo: string }> {
  const { data: realizadoData, error: erroRealizado } = await client
    .from("lancamento_realizado")
    .select("valor")
    .eq("tenant_id", tenantId)
    .eq("centro_custo_id", centroCustoId)
    .like("competencia", `${exercicio}-%`);
  if (erroRealizado) return { ok: false, motivo: erroRealizado.message };

  const { data: reservadoData, error: erroReservado } = await client
    .from("solicitacao_compra")
    .select("valor")
    .eq("tenant_id", tenantId)
    .eq("centro_custo_id", centroCustoId)
    .eq("exercicio", exercicio)
    .in("status", ["PENDENTE", "APROVADA"]);
  if (erroReservado) return { ok: false, motivo: erroReservado.message };

  const totalRealizado = (realizadoData as Array<{ valor: number }>).reduce((s, r) => s + r.valor, 0);
  const totalReservado = (reservadoData as Array<{ valor: number }>).reduce((s, r) => s + r.valor, 0);
  return { ok: true, totalRealizado, totalReservado };
}

/**
 * Solicita uma compra contra o orçamento do centro de custo. Se o valor
 * exceder o saldo disponível, a solicitação nasce BLOQUEADA (nada é
 * reservado); senão nasce PENDENTE e passa a contar como reservado até
 * ser decidida — a reserva orçamentária exigida pelo requisito.
 */
export async function solicitarCompra(
  centroCustoCodigo: string,
  exercicio: number,
  valor: number,
  descricao: string
): Promise<ResultadoOrcamento<SolicitacaoCompra>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  const centro = await acharCentroCusto(ctx.client, ctx.tenantId, centroCustoCodigo);
  if (!centro.ok) return { persistido: false, motivo: centro.motivo };

  const { data: orcamentoRow, error: erroOrcamento } = await ctx.client
    .from("orcamento_anual")
    .select("valor_orcado_anual")
    .eq("tenant_id", ctx.tenantId)
    .eq("centro_custo_id", centro.id)
    .eq("exercicio", exercicio)
    .maybeSingle();
  if (erroOrcamento) return { persistido: false, motivo: erroOrcamento.message };
  if (!orcamentoRow) {
    return { persistido: false, motivo: `Nenhum orçamento definido para ${centroCustoCodigo}/${exercicio} — defina o orçamento anual antes.` };
  }

  const totais = await calcularTotaisConsumidos(ctx.client, ctx.tenantId, centro.id, exercicio);
  if (!totais.ok) return { persistido: false, motivo: totais.motivo };

  const resultado = verificarSaldoOrcamentario(orcamentoRow.valor_orcado_anual as number, totais.totalRealizado, totais.totalReservado, valor);
  const status: StatusSolicitacaoCompra = resultado.bloqueada ? "BLOQUEADA" : "PENDENTE";

  const { data: row, error } = await ctx.client
    .from("solicitacao_compra")
    .insert({
      tenant_id: ctx.tenantId,
      centro_custo_id: centro.id,
      exercicio,
      valor,
      descricao,
      status,
      motivo: resultado.motivo,
      saldo_disponivel_no_momento: resultado.saldoDisponivelAntes,
    })
    .select(COLUNAS_SOLICITACAO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar solicitação: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "solicitacao_compra",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraSolicitacao(row as SolicitacaoRow, { id: centro.id, codigo: centroCustoCodigo, nome: centro.nome }) };
}

/** Aprova ou rejeita uma solicitação PENDENTE — o passo seguinte do workflow. */
export async function decidirSolicitacao(id: string, aprovar: boolean): Promise<ResultadoOrcamento<SolicitacaoCompra>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: existente, error: erroBusca } = await ctx.client
    .from("solicitacao_compra")
    .select("id, centro_custo_id, status")
    .eq("tenant_id", ctx.tenantId)
    .eq("id", id)
    .maybeSingle();
  if (erroBusca) return { persistido: false, motivo: erroBusca.message };
  if (!existente) return { persistido: false, motivo: "Solicitação não encontrada." };
  if (existente.status !== "PENDENTE") {
    return { persistido: false, motivo: `Solicitação já foi decidida (status atual: ${existente.status}) — não é possível decidir de novo.` };
  }

  const novoStatus: StatusSolicitacaoCompra = aprovar ? "APROVADA" : "REJEITADA";
  const { data: row, error } = await ctx.client
    .from("solicitacao_compra")
    .update({ status: novoStatus, decidido_em: new Date().toISOString() })
    .eq("tenant_id", ctx.tenantId)
    .eq("id", id)
    .select(COLUNAS_SOLICITACAO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao decidir: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: "solicitacao_compra",
    entidadeId: row.id,
    antes: { status: existente.status },
    depois: row as unknown as Record<string, unknown>,
  });

  const { data: centroData } = await ctx.client.from("centro_custo").select("id, codigo, nome").eq("id", existente.centro_custo_id).maybeSingle();
  const centro = (centroData as CentroCusto | null) ?? { id: existente.centro_custo_id, codigo: "?", nome: "?" };

  return { persistido: true, dados: paraSolicitacao(row as SolicitacaoRow, centro) };
}

/** Lista todas as solicitações — o "log do workflow" exigido como evidência do R17. */
export async function listarSolicitacoesCompra(): Promise<ResultadoOrcamento<SolicitacaoCompra[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data: rows, error } = await ctx.client
    .from("solicitacao_compra")
    .select(COLUNAS_SOLICITACAO)
    .eq("tenant_id", ctx.tenantId)
    .order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const solicitacoes = rows as SolicitacaoRow[];
  if (solicitacoes.length === 0) return { persistido: true, dados: [] };

  const centroIds = [...new Set(solicitacoes.map((s) => s.centro_custo_id))];
  const { data: centrosData } = await ctx.client.from("centro_custo").select("id, codigo, nome").in("id", centroIds);
  const mapaCentros = new Map((centrosData as CentroCusto[] | null ?? []).map((c) => [c.id, c]));

  const lista: SolicitacaoCompra[] = [];
  for (const s of solicitacoes) {
    const centro = mapaCentros.get(s.centro_custo_id);
    if (!centro) continue;
    lista.push(paraSolicitacao(s, centro));
  }
  return { persistido: true, dados: lista };
}
