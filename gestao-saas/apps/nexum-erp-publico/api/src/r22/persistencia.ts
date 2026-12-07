// apps/api/src/r22/persistencia.ts — R22: persistência da liquidação integrada.
// Duas categorias, de propósito diferente:
//   1. Setup (criarEmpenho, criarNotaFiscal, listagens) — best-effort, mesmo
//      padrão de folha/conciliacao/siafem: se o Supabase não estiver
//      configurado, devolve { persistido: false, motivo }.
//   2. liquidar() — NÃO é best-effort. Chama a função Postgres
//      liquidar_nota_fiscal (0005_contabil_patrimonio.sql) via
//      client.rpc(...), que roda em uma única transação. Ou grava os três
//      efeitos (empenho + contábil + patrimônio) e devolve o resultado, ou
//      nada é gravado e devolvemos o motivo do rollback (ex.: saldo
//      insuficiente). Não existe "calculado mas não persistido" aqui —
//      atomicidade é propriedade do banco, não da API.
import type {
  BemPatrimonial,
  Empenho,
  IndicadoresR25,
  LiquidacaoResumo,
  NotaFiscal,
  PartidaContabil,
  Recebimento,
  ResultadoConferencia,
  ResultadoLiquidacao,
} from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { calcularIndicadores, conferirTripleMatch } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoPersistenciaR22<T> {
  persistido: boolean;
  motivo?: string;
  dados?: T;
}

interface EmpenhoRow {
  id: string;
  numero: string;
  fornecedor: string;
  descricao: string;
  quantidade: number;
  valor_empenhado: number;
  valor_liquidado: number;
}
const paraEmpenho = (r: EmpenhoRow): Empenho => ({
  id: r.id,
  numero: r.numero,
  fornecedor: r.fornecedor,
  descricao: r.descricao,
  quantidade: r.quantidade,
  valorEmpenhado: r.valor_empenhado,
  valorLiquidado: r.valor_liquidado,
  saldo: r.valor_empenhado - r.valor_liquidado,
});

interface NotaFiscalRow {
  id: string;
  numero: string;
  fornecedor: string;
  descricao_bem: string;
  quantidade: number;
  valor: number;
  empenho_id: string;
  liquidada: boolean;
}
const paraNotaFiscal = (r: NotaFiscalRow): NotaFiscal => ({
  id: r.id,
  numero: r.numero,
  fornecedor: r.fornecedor,
  descricaoBem: r.descricao_bem,
  quantidade: r.quantidade,
  valor: r.valor,
  empenhoId: r.empenho_id,
  liquidada: r.liquidada,
});

interface BemRow {
  id: string;
  tombamento: string;
  descricao: string;
  valor_aquisicao: number;
}
const paraBem = (r: BemRow): BemPatrimonial => ({
  id: r.id,
  tombamento: r.tombamento,
  descricao: r.descricao,
  valorAquisicao: r.valor_aquisicao,
});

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

export async function criarEmpenho(input: {
  numero: string;
  fornecedor: string;
  descricao: string;
  quantidade: number;
  valorEmpenhado: number;
}): Promise<ResultadoPersistenciaR22<Empenho>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  try {
    const { data: row, error } = await ctx.client
      .from("empenho")
      .insert({
        tenant_id: ctx.tenantId,
        numero: input.numero,
        fornecedor: input.fornecedor,
        descricao: input.descricao,
        quantidade: input.quantidade,
        valor_empenhado: input.valorEmpenhado,
      })
      .select("id, numero, fornecedor, descricao, quantidade, valor_empenhado, valor_liquidado")
      .single();
    if (error || !row) return { persistido: false, motivo: `Falha ao gravar empenho: ${error?.message ?? "sem retorno"}` };

    await gravarAuditoria(ctx.client, {
      tenantId: ctx.tenantId,
      acao: "CREATE",
      entidade: "empenho",
      entidadeId: row.id,
      depois: row as unknown as Record<string, unknown>,
    });

    return { persistido: true, dados: paraEmpenho(row as EmpenhoRow) };
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "erro desconhecido";
    return { persistido: false, motivo: `Falha inesperada ao persistir empenho: ${mensagem}` };
  }
}

export async function listarEmpenhos(): Promise<ResultadoPersistenciaR22<Empenho[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };
  const { data, error } = await ctx.client
    .from("empenho")
    .select("id, numero, fornecedor, descricao, quantidade, valor_empenhado, valor_liquidado")
    .eq("tenant_id", ctx.tenantId)
    .order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data as EmpenhoRow[]).map(paraEmpenho) };
}

export async function criarNotaFiscal(input: {
  numero: string;
  fornecedor: string;
  descricaoBem: string;
  quantidade: number;
  valor: number;
  empenhoId: string;
}): Promise<ResultadoPersistenciaR22<NotaFiscal>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  try {
    const { data: row, error } = await ctx.client
      .from("nota_fiscal")
      .insert({
        tenant_id: ctx.tenantId,
        numero: input.numero,
        fornecedor: input.fornecedor,
        descricao_bem: input.descricaoBem,
        quantidade: input.quantidade,
        valor: input.valor,
        empenho_id: input.empenhoId,
      })
      .select("id, numero, fornecedor, descricao_bem, quantidade, valor, empenho_id, liquidada")
      .single();
    if (error || !row) return { persistido: false, motivo: `Falha ao gravar nota fiscal: ${error?.message ?? "sem retorno"}` };

    await gravarAuditoria(ctx.client, {
      tenantId: ctx.tenantId,
      acao: "CREATE",
      entidade: "nota_fiscal",
      entidadeId: row.id,
      depois: row as unknown as Record<string, unknown>,
    });

    return { persistido: true, dados: paraNotaFiscal(row as NotaFiscalRow) };
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "erro desconhecido";
    return { persistido: false, motivo: `Falha inesperada ao persistir nota fiscal: ${mensagem}` };
  }
}

export async function listarNotasFiscais(apenasPendentes = false): Promise<ResultadoPersistenciaR22<NotaFiscal[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };
  let query = ctx.client
    .from("nota_fiscal")
    .select("id, numero, fornecedor, descricao_bem, quantidade, valor, empenho_id, liquidada")
    .eq("tenant_id", ctx.tenantId)
    .order("criado_em", { ascending: false });
  if (apenasPendentes) query = query.eq("liquidada", false);
  const { data, error } = await query;
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data as NotaFiscalRow[]).map(paraNotaFiscal) };
}

export async function listarPatrimonio(): Promise<ResultadoPersistenciaR22<BemPatrimonial[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };
  const { data, error } = await ctx.client
    .from("bem_patrimonial")
    .select("id, tombamento, descricao, valor_aquisicao")
    .eq("tenant_id", ctx.tenantId)
    .order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data as BemRow[]).map(paraBem) };
}

/**
 * Liquida a nota fiscal chamando a transação atômica no banco (RPC
 * liquidar_nota_fiscal). Não é best-effort: `persistido: false` aqui
 * significa que NADA foi gravado (a transação inteira reverteu).
 */
export async function liquidar(notaFiscalId: string): Promise<ResultadoPersistenciaR22<ResultadoLiquidacao>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data, error } = await ctx.client.rpc("liquidar_nota_fiscal", {
    p_tenant_id: ctx.tenantId,
    p_nota_fiscal_id: notaFiscalId,
  });
  // Motivo cru ("CODIGO: mensagem") — quem decide como exibir/traduzir é a rota,
  // via traduzirErroRpc (motor.ts), pra manter o código do erro disponível.
  if (error) return { persistido: false, motivo: error.message };

  return { persistido: true, dados: data as ResultadoLiquidacao };
}

interface LiquidacaoRow {
  id: string;
  nota_fiscal_id: string;
  empenho_id: string;
  valor: number;
  data: string;
}
interface LancamentoRow {
  id: string;
  liquidacao_id: string;
  historico: string;
}
interface PartidaRow {
  lancamento_id: string;
  conta_id: string;
  tipo: "D" | "C";
  valor: number;
}
interface ContaRow {
  id: string;
  codigo: string;
  nome: string;
}
interface BemComLiquidacaoRow extends BemRow {
  liquidacao_id: string;
}

/**
 * Junta liquidacao + nota_fiscal + empenho + lancamento_contabil + partida_contabil
 * + bem_patrimonial numa lista só (R25: dashboard com drill-down até a NF). Sem
 * embed do PostgREST (nunca usado neste projeto) — busca cada tabela em paralelo
 * e junta em memória, no mesmo espírito best-effort do resto do arquivo. Volume
 * é baixo (liquidações por tenant), então isso é rápido mesmo sem embed.
 */
export async function listarLiquidacoes(): Promise<
  ResultadoPersistenciaR22<{ indicadores: IndicadoresR25; liquidacoes: LiquidacaoResumo[] }>
> {
  const vazio = { indicadores: calcularIndicadores([]), liquidacoes: [] as LiquidacaoResumo[] };
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: vazio };

  const { data: liquidacaoRows, error: erroLiq } = await ctx.client
    .from("liquidacao")
    .select("id, nota_fiscal_id, empenho_id, valor, data")
    .eq("tenant_id", ctx.tenantId)
    .order("criado_em", { ascending: false });
  if (erroLiq) return { persistido: false, motivo: erroLiq.message, dados: vazio };
  if (!liquidacaoRows || liquidacaoRows.length === 0) return { persistido: true, dados: vazio };

  const rows = liquidacaoRows as LiquidacaoRow[];
  const notaIds = [...new Set(rows.map((r) => r.nota_fiscal_id))];
  const empenhoIds = [...new Set(rows.map((r) => r.empenho_id))];
  const liquidacaoIds = rows.map((r) => r.id);

  const [notasResp, empenhosResp, lancamentosResp, bensResp, contasResp] = await Promise.all([
    ctx.client.from("nota_fiscal").select("id, numero, fornecedor, descricao_bem").in("id", notaIds),
    ctx.client.from("empenho").select("id, numero").in("id", empenhoIds),
    ctx.client.from("lancamento_contabil").select("id, liquidacao_id, historico").in("liquidacao_id", liquidacaoIds),
    ctx.client.from("bem_patrimonial").select("id, liquidacao_id, tombamento, descricao, valor_aquisicao").in("liquidacao_id", liquidacaoIds),
    ctx.client.from("conta_contabil").select("id, codigo, nome").eq("tenant_id", ctx.tenantId),
  ]);

  const lancamentos = (lancamentosResp.data ?? []) as LancamentoRow[];
  const lancamentoIds = lancamentos.map((l) => l.id);
  const { data: partidasData } = lancamentoIds.length
    ? await ctx.client.from("partida_contabil").select("lancamento_id, conta_id, tipo, valor").in("lancamento_id", lancamentoIds)
    : { data: [] as PartidaRow[] };

  const mapaNotas = new Map((notasResp.data as NotaFiscalRow[] | null ?? []).map((n) => [n.id, n]));
  const mapaEmpenhos = new Map((empenhosResp.data as Array<{ id: string; numero: string }> | null ?? []).map((e) => [e.id, e]));
  const mapaContas = new Map((contasResp.data as ContaRow[] | null ?? []).map((c) => [c.id, `${c.codigo} ${c.nome}`]));
  const mapaBens = new Map((bensResp.data as BemComLiquidacaoRow[] | null ?? []).map((b) => [b.liquidacao_id, b]));
  const lancamentoPorLiquidacao = new Map(lancamentos.map((l) => [l.liquidacao_id, l]));
  const partidasPorLancamento = new Map<string, PartidaRow[]>();
  (partidasData as PartidaRow[] | null ?? []).forEach((p) => {
    const lista = partidasPorLancamento.get(p.lancamento_id) ?? [];
    lista.push(p);
    partidasPorLancamento.set(p.lancamento_id, lista);
  });

  const liquidacoes: LiquidacaoResumo[] = [];
  for (const row of rows) {
    const nota = mapaNotas.get(row.nota_fiscal_id);
    const empenho = mapaEmpenhos.get(row.empenho_id);
    const lancamento = lancamentoPorLiquidacao.get(row.id);
    const bem = mapaBens.get(row.id);
    if (!nota || !empenho || !lancamento || !bem) continue; // dado inconsistente — não deveria acontecer (RPC é atômico)

    const partidas: PartidaContabil[] = (partidasPorLancamento.get(lancamento.id) ?? []).map((p) => ({
      conta: mapaContas.get(p.conta_id) ?? "conta desconhecida",
      tipo: p.tipo,
      valor: p.valor,
    }));

    liquidacoes.push({
      id: row.id,
      data: row.data,
      valor: row.valor,
      notaFiscal: { id: nota.id, numero: nota.numero, fornecedor: nota.fornecedor, descricaoBem: nota.descricao_bem },
      empenho: { id: empenho.id, numero: empenho.numero },
      lancamento: { id: lancamento.id, historico: lancamento.historico, partidas },
      bem: { id: bem.id, tombamento: bem.tombamento, descricao: bem.descricao, valorAquisicao: bem.valor_aquisicao },
    });
  }

  return { persistido: true, dados: { indicadores: calcularIndicadores(liquidacoes), liquidacoes } };
}

interface RecebimentoRow {
  id: string;
  nota_fiscal_id: string;
  quantidade_recebida: number;
  valor_recebido: number;
  divergente: boolean;
  detalhe: string;
  criado_em: string;
}
const paraRecebimento = (r: RecebimentoRow): Recebimento => ({
  id: r.id,
  notaFiscalId: r.nota_fiscal_id,
  quantidadeRecebida: r.quantidade_recebida,
  valorRecebido: r.valor_recebido,
  divergente: r.divergente,
  detalhe: r.detalhe,
  criadoEm: r.criado_em,
});

/**
 * Registra o recebimento de uma nota fiscal e roda o triplo check (R20):
 * pedido (empenho) × nota fiscal × recebimento. Best-effort, como
 * criarEmpenho/criarNotaFiscal — não é uma transação multi-tabela atômica,
 * é um insert simples + audit_log.
 */
export async function registrarRecebimento(input: {
  notaFiscalId: string;
  quantidadeRecebida: number;
  valorRecebido: number;
}): Promise<ResultadoPersistenciaR22<ResultadoConferencia>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };
  try {
    const { data: notaRow, error: erroNota } = await ctx.client
      .from("nota_fiscal")
      .select("id, numero, quantidade, valor, empenho_id")
      .eq("tenant_id", ctx.tenantId)
      .eq("id", input.notaFiscalId)
      .single();
    if (erroNota || !notaRow) return { persistido: false, motivo: `Nota fiscal não encontrada: ${erroNota?.message ?? "sem retorno"}` };

    const { data: empenhoRow, error: erroEmpenho } = await ctx.client
      .from("empenho")
      .select("id, numero, quantidade, valor_empenhado")
      .eq("tenant_id", ctx.tenantId)
      .eq("id", (notaRow as { empenho_id: string }).empenho_id)
      .single();
    if (erroEmpenho || !empenhoRow) return { persistido: false, motivo: `Empenho da nota fiscal não encontrado: ${erroEmpenho?.message ?? "sem retorno"}` };

    const nota = notaRow as { id: string; numero: string; quantidade: number; valor: number; empenho_id: string };
    const empenho = empenhoRow as { id: string; numero: string; quantidade: number; valor_empenhado: number };

    const resultado = conferirTripleMatch(
      { quantidade: empenho.quantidade, valor: empenho.valor_empenhado },
      { quantidade: nota.quantidade, valor: nota.valor },
      { quantidade: input.quantidadeRecebida, valor: input.valorRecebido },
    );

    const { data: row, error } = await ctx.client
      .from("recebimento")
      .insert({
        tenant_id: ctx.tenantId,
        nota_fiscal_id: input.notaFiscalId,
        quantidade_recebida: input.quantidadeRecebida,
        valor_recebido: input.valorRecebido,
        divergente: resultado.divergente,
        detalhe: resultado.detalhe,
      })
      .select("id, nota_fiscal_id, quantidade_recebida, valor_recebido, divergente, detalhe, criado_em")
      .single();
    if (error || !row) return { persistido: false, motivo: `Falha ao gravar recebimento: ${error?.message ?? "sem retorno"}` };

    await gravarAuditoria(ctx.client, {
      tenantId: ctx.tenantId,
      acao: "CREATE",
      entidade: "recebimento",
      entidadeId: row.id,
      depois: row as unknown as Record<string, unknown>,
    });

    const dados: ResultadoConferencia = {
      pedido: { numero: empenho.numero, quantidade: empenho.quantidade, valor: empenho.valor_empenhado },
      nota: { numero: nota.numero, quantidade: nota.quantidade, valor: nota.valor },
      recebimento: { quantidade: input.quantidadeRecebida, valor: input.valorRecebido },
      divergenteQuantidade: resultado.divergenteQuantidade,
      divergenteValor: resultado.divergenteValor,
      divergente: resultado.divergente,
      detalhe: resultado.detalhe,
    };
    return { persistido: true, dados };
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "erro desconhecido";
    return { persistido: false, motivo: `Falha inesperada ao registrar recebimento: ${mensagem}` };
  }
}

/**
 * Lista o relatório de conferência fiscal completo (evidência exigida pelo
 * R20): cada recebimento já junto com a nota fiscal e o empenho de origem.
 * Mesmo estilo sem-embed do listarLiquidacoes (R25).
 */
export async function listarRecebimentos(): Promise<ResultadoPersistenciaR22<ResultadoConferencia[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data: recebimentoRows, error: erroReceb } = await ctx.client
    .from("recebimento")
    .select("id, nota_fiscal_id, quantidade_recebida, valor_recebido, divergente, detalhe, criado_em")
    .eq("tenant_id", ctx.tenantId)
    .order("criado_em", { ascending: false });
  if (erroReceb) return { persistido: false, motivo: erroReceb.message, dados: [] };
  if (!recebimentoRows || recebimentoRows.length === 0) return { persistido: true, dados: [] };

  const rows = recebimentoRows as RecebimentoRow[];
  const notaIds = [...new Set(rows.map((r) => r.nota_fiscal_id))];

  const { data: notasData } = await ctx.client
    .from("nota_fiscal")
    .select("id, numero, quantidade, valor, empenho_id")
    .in("id", notaIds);
  const notas = (notasData ?? []) as Array<{ id: string; numero: string; quantidade: number; valor: number; empenho_id: string }>;
  const empenhoIds = [...new Set(notas.map((n) => n.empenho_id))];

  const { data: empenhosData } = empenhoIds.length
    ? await ctx.client.from("empenho").select("id, numero, quantidade, valor_empenhado").in("id", empenhoIds)
    : { data: [] as Array<{ id: string; numero: string; quantidade: number; valor_empenhado: number }> };
  const empenhos = (empenhosData ?? []) as Array<{ id: string; numero: string; quantidade: number; valor_empenhado: number }>;

  const mapaNotas = new Map(notas.map((n) => [n.id, n]));
  const mapaEmpenhos = new Map(empenhos.map((e) => [e.id, e]));

  const relatorio: ResultadoConferencia[] = [];
  for (const row of rows) {
    const nota = mapaNotas.get(row.nota_fiscal_id);
    if (!nota) continue;
    const empenho = mapaEmpenhos.get(nota.empenho_id);
    if (!empenho) continue;

    relatorio.push({
      pedido: { numero: empenho.numero, quantidade: empenho.quantidade, valor: empenho.valor_empenhado },
      nota: { numero: nota.numero, quantidade: nota.quantidade, valor: nota.valor },
      recebimento: { quantidade: row.quantidade_recebida, valor: row.valor_recebido },
      divergenteQuantidade: nota.quantidade !== row.quantidade_recebida || nota.quantidade > empenho.quantidade,
      divergenteValor: nota.valor !== row.valor_recebido,
      divergente: row.divergente,
      detalhe: row.detalhe,
    });
  }
  return { persistido: true, dados: relatorio };
}

/**
 * Checagem rápida usada pela rota /liquidar (R20: bloqueio do fluxo):
 * devolve true só quando existe um recebimento gravado E divergente para
 * a nota fiscal. Sem recebimento ainda registrado, não bloqueia — mantém
 * o fluxo de liquidação direta do R22 funcionando como antes.
 */
export async function recebimentoBloqueiaLiquidacao(notaFiscalId: string): Promise<boolean> {
  const ctx = await comTenant();
  if (!ctx.ok) return false;
  const { data } = await ctx.client
    .from("recebimento")
    .select("divergente")
    .eq("tenant_id", ctx.tenantId)
    .eq("nota_fiscal_id", notaFiscalId)
    .maybeSingle();
  return Boolean((data as { divergente: boolean } | null)?.divergente);
}
