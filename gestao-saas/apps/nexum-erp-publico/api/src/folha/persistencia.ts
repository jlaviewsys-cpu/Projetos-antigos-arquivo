// apps/api/src/folha/persistencia.ts — Persistência do holerite (R01/R05) no Supabase.
// Best-effort de propósito: o motor já é 100% testado e determinístico (folha.test.ts),
// então uma falha de banco (Supabase fora do ar, .env.local não configurado em dev) NÃO
// deve impedir o usuário de ver o cálculo. A rota decide o que fazer com `persistido`.
// Grava: empregado (upsert), holerite, verba_holerite (1 linha por verba) e audit_log (R34),
// seguindo a migração 0003_folha.sql.
import type {
  AlteracaoSalarial,
  Ausencia,
  AvisoFerias,
  CertidaoTempoServico,
  EventoAcumuloProvisao,
  HistoricoSalarial,
  Holerite,
  ImpactoBeneficio,
  IndicadoresProvisao,
  ProgramacaoFerias,
  RegraBeneficio,
  SaldoProvisaoEmpregado,
  TipoAusencia,
} from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { calcularCertidaoTempoServico, calcularImpactoBeneficio, calcularIndicadoresProvisao, regraBeneficioPadrao, salarioVigenteEm } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoPersistencia {
  persistido: boolean;
  motivo?: string; // preenchido só quando persistido = false
  holeriteId?: string;
}

export async function persistirHolerite(holerite: Holerite): Promise<ResultadoPersistencia> {
  const client = supabaseAdmin();
  if (!client) {
    return { persistido: false, motivo: "Supabase não configurado (ver apps/api/.env.example)." };
  }

  try {
    const tenantId = await tenantUnicoId(client);
    if (!tenantId) {
      return {
        persistido: false,
        motivo: "Nenhum tenant cadastrado — rode 0001_fundacao.sql e crie um tenant antes de persistir.",
      };
    }

    // 1) Empregado — upsert por (tenant_id, matricula), como definido em 0003_folha.sql.
    const { data: empregadoRow, error: erroEmpregado } = await client
      .from("empregado")
      .upsert(
        {
          tenant_id: tenantId,
          matricula: holerite.empregado.matricula,
          nome: holerite.empregado.nome,
          salario_base: holerite.empregado.salarioBase,
          regime: holerite.empregado.regime,
          dependentes: holerite.empregado.dependentes,
        },
        { onConflict: "tenant_id,matricula" }
      )
      .select("id")
      .single();
    if (erroEmpregado || !empregadoRow) {
      return { persistido: false, motivo: `Falha ao gravar empregado: ${erroEmpregado?.message ?? "sem retorno"}` };
    }

    // 2) Holerite (cabeçalho do resultado)
    const { data: holeriteRow, error: erroHolerite } = await client
      .from("holerite")
      .insert({
        tenant_id: tenantId,
        empregado_id: empregadoRow.id,
        competencia: holerite.competencia,
        total_proventos: holerite.totalProventos,
        total_descontos: holerite.totalDescontos,
        liquido: holerite.liquido,
        base_inss: holerite.baseINSS,
        base_irrf: holerite.baseIRRF,
        base_fgts: holerite.baseFGTS,
        fgts_depositado: holerite.fgtsDepositado,
        inconsistencias_ponto: holerite.inconsistenciasPonto,
      })
      .select("id")
      .single();
    if (erroHolerite || !holeriteRow) {
      return { persistido: false, motivo: `Falha ao gravar holerite: ${erroHolerite?.message ?? "sem retorno"}` };
    }
    const holeriteId = holeriteRow.id as string;

    // 3) Verbas — 1 linha por item, com a explicação (regra) que a Comissão vai conferir.
    if (holerite.verbas.length > 0) {
      const { error: erroVerbas } = await client.from("verba_holerite").insert(
        holerite.verbas.map((v) => ({
          tenant_id: tenantId,
          holerite_id: holeriteId,
          codigo: v.codigo,
          descricao: v.descricao,
          tipo: v.tipo,
          referencia: v.referencia ?? null,
          valor: v.valor,
          regra: v.regra,
        }))
      );
      if (erroVerbas) {
        return { persistido: false, motivo: `Holerite gravado, mas falhou ao gravar verbas: ${erroVerbas.message}`, holeriteId };
      }
    }

    // 4) Trilha de auditoria (R34) — obrigatória em toda escrita relevante (CONVENTIONS.md).
    const auditoria = await gravarAuditoria(client, {
      tenantId: tenantId,
      acao: "CREATE",
      entidade: "holerite",
      entidadeId: holeriteId,
      depois: holerite as unknown as Record<string, unknown>,
    });
    if (!auditoria.ok) {
      return { persistido: false, motivo: `Holerite gravado, mas falhou o audit_log: ${auditoria.erro}`, holeriteId };
    }

    return { persistido: true, holeriteId };
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "erro desconhecido";
    return { persistido: false, motivo: `Falha inesperada ao persistir: ${mensagem}` };
  }
}

// ---------------------------------------------------------------------
// R08 — Alteração salarial retroativa + versionamento. Funções isoladas
// do fluxo de cálculo acima: não tocam em persistirHolerite nem no
// upsert de empregado feito lá, pra não arriscar o R01/R05 já fechado.
// ---------------------------------------------------------------------

export interface ResultadoPersistenciaFolha<T> {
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

interface ContextoEmpregado {
  ok: true;
  client: NonNullable<ReturnType<typeof supabaseAdmin>>;
  tenantId: string;
  empregadoId: string;
  salarioAtual: number;
  nome: string;
}

async function acharEmpregado(matricula: string): Promise<ContextoEmpregado | { ok: false; motivo: string }> {
  const ctx = await comTenant();
  if (!ctx.ok) return ctx;
  const { data, error } = await ctx.client
    .from("empregado")
    .select("id, nome, salario_base")
    .eq("tenant_id", ctx.tenantId)
    .eq("matricula", matricula)
    .maybeSingle();
  if (error) return { ok: false, motivo: error.message };
  if (!data) {
    return { ok: false, motivo: "Empregado não encontrado — calcule ao menos um holerite antes de alterar o salário." };
  }
  const row = data as { id: string; nome: string; salario_base: number };
  return { ok: true, client: ctx.client, tenantId: ctx.tenantId, empregadoId: row.id, salarioAtual: row.salario_base, nome: row.nome };
}

/**
 * Registra uma alteração salarial (retroativa ou não) via a RPC atômica
 * alterar_salario_empregado. Não é best-effort: `persistido: false` aqui
 * significa que nada foi gravado (rollback real — ex.: SEM_ALTERACAO).
 */
export async function alterarSalario(input: {
  matricula: string;
  salarioNovo: number;
  competenciaVigencia: string;
  motivo: string;
}): Promise<ResultadoPersistenciaFolha<AlteracaoSalarial>> {
  const ctx = await acharEmpregado(input.matricula);
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data, error } = await ctx.client.rpc("alterar_salario_empregado", {
    p_tenant_id: ctx.tenantId,
    p_empregado_id: ctx.empregadoId,
    p_salario_novo: input.salarioNovo,
    p_competencia_vigencia: input.competenciaVigencia,
    p_motivo: input.motivo,
  });
  if (error) return { persistido: false, motivo: error.message };

  return { persistido: true, dados: data as AlteracaoSalarial };
}

interface HistoricoSalarialRow {
  id: string;
  empregado_id: string;
  salario_anterior: number;
  salario_novo: number;
  competencia_vigencia: string;
  motivo: string;
  criado_em: string;
}
const paraHistorico = (r: HistoricoSalarialRow): HistoricoSalarial => ({
  id: r.id,
  empregadoId: r.empregado_id,
  salarioAnterior: r.salario_anterior,
  salarioNovo: r.salario_novo,
  competenciaVigencia: r.competencia_vigencia,
  motivo: r.motivo,
  criadoEm: r.criado_em,
});

/** Lista a trilha (histórico) de alterações salariais de um empregado — a evidência do R08. */
export async function listarHistoricoSalarial(matricula: string): Promise<ResultadoPersistenciaFolha<HistoricoSalarial[]>> {
  const ctx = await acharEmpregado(matricula);
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client
    .from("historico_salarial")
    .select("id, empregado_id, salario_anterior, salario_novo, competencia_vigencia, motivo, criado_em")
    .eq("tenant_id", ctx.tenantId)
    .eq("empregado_id", ctx.empregadoId)
    .order("competencia_vigencia", { ascending: true });
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data as HistoricoSalarialRow[]).map(paraHistorico) };
}

/**
 * Resolve o salário vigente numa competência (prova o versionamento
 * funcional, não só o log): busca o salário atual + a trilha do
 * empregado e chama salarioVigenteEm (motor.ts, pura e testada).
 */
export async function consultarSalarioVigente(
  matricula: string,
  competencia: string
): Promise<ResultadoPersistenciaFolha<{ salario: number }>> {
  const ctx = await acharEmpregado(matricula);
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const historicoResp = await listarHistoricoSalarial(matricula);
  const salario = salarioVigenteEm(historicoResp.dados ?? [], ctx.salarioAtual, competencia);
  return { persistido: true, dados: { salario } };
}

// ---------------------------------------------------------------------
// R07 — Férias + provisões financeiras. Isolado do resto do módulo:
// só lê empregado (via acharEmpregado, já existente) e grava nas duas
// tabelas novas via as RPCs atômicas (0010_r07_provisao_ferias.sql).
// ---------------------------------------------------------------------

/**
 * Registra o acúmulo mensal de provisão (RPC acumular_provisao_ferias).
 * Não é best-effort: `persistido: false` = rollback real (ex.: já existe
 * acúmulo pra essa competência).
 */
export async function acumularProvisao(matricula: string, competencia: string): Promise<ResultadoPersistenciaFolha<EventoAcumuloProvisao>> {
  const ctx = await acharEmpregado(matricula);
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data, error } = await ctx.client.rpc("acumular_provisao_ferias", {
    p_tenant_id: ctx.tenantId,
    p_empregado_id: ctx.empregadoId,
    p_competencia: competencia,
  });
  if (error) return { persistido: false, motivo: error.message };

  return { persistido: true, dados: data as EventoAcumuloProvisao };
}

/**
 * Programa férias (RPC programar_ferias). `persistido: false` aqui pode
 * significar SALDO_PROVISAO_INSUFICIENTE — o bloqueio real exigido pelo
 * R07 (não é só validação de tela).
 */
export async function programarFerias(matricula: string, dataInicio: string, dias: number): Promise<ResultadoPersistenciaFolha<AvisoFerias>> {
  const ctx = await acharEmpregado(matricula);
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data, error } = await ctx.client.rpc("programar_ferias", {
    p_tenant_id: ctx.tenantId,
    p_empregado_id: ctx.empregadoId,
    p_data_inicio: dataInicio,
    p_dias: dias,
  });
  if (error) return { persistido: false, motivo: error.message };

  return { persistido: true, dados: data as AvisoFerias };
}

interface ProgramacaoFeriasRow {
  id: string;
  empregado_id: string;
  data_inicio: string;
  dias: number;
  valor_pago: number;
  criado_em: string;
}

/** Relatório de escala: todas as programações de férias já registradas, com o empregado. */
export async function listarProgramacoesFerias(): Promise<ResultadoPersistenciaFolha<ProgramacaoFerias[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data: rows, error } = await ctx.client
    .from("programacao_ferias")
    .select("id, empregado_id, data_inicio, dias, valor_pago, criado_em")
    .eq("tenant_id", ctx.tenantId)
    .order("data_inicio", { ascending: true });
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  const programacoes = rows as ProgramacaoFeriasRow[];
  if (programacoes.length === 0) return { persistido: true, dados: [] };

  const empregadoIds = [...new Set(programacoes.map((p) => p.empregado_id))];
  const { data: empregadosData } = await ctx.client.from("empregado").select("id, matricula, nome").in("id", empregadoIds);
  const mapaEmpregados = new Map((empregadosData as Array<{ id: string; matricula: string; nome: string }> | null ?? []).map((e) => [e.id, e]));

  const lista: ProgramacaoFerias[] = [];
  for (const p of programacoes) {
    const empregado = mapaEmpregados.get(p.empregado_id);
    if (!empregado) continue;
    const dataFim = new Date(p.data_inicio + "T00:00:00");
    dataFim.setDate(dataFim.getDate() + (p.dias - 1));
    lista.push({
      id: p.id,
      empregado,
      dataInicio: p.data_inicio,
      dataFim: dataFim.toISOString().slice(0, 10),
      dias: p.dias,
      valorPago: p.valor_pago,
      criadoEm: p.criado_em,
    });
  }
  return { persistido: true, dados: lista };
}

interface ProvisaoFeriasRow {
  empregado_id: string;
  saldo_apos: number;
  criado_em: string;
}

/** Dashboard de provisões: saldo atual (última linha) por empregado + indicadores agregados. */
export async function listarSaldosProvisao(): Promise<
  ResultadoPersistenciaFolha<{ indicadores: IndicadoresProvisao; saldos: SaldoProvisaoEmpregado[] }>
> {
  const vazio = { indicadores: calcularIndicadoresProvisao([]), saldos: [] as SaldoProvisaoEmpregado[] };
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: vazio };

  const { data: rows, error } = await ctx.client
    .from("provisao_ferias")
    .select("empregado_id, saldo_apos, criado_em")
    .eq("tenant_id", ctx.tenantId)
    .order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: vazio };
  const eventos = rows as ProvisaoFeriasRow[];
  if (eventos.length === 0) return { persistido: true, dados: vazio };

  // Já ordenado desc por criado_em — a primeira ocorrência de cada empregado é o saldo atual.
  const saldoAtualPorEmpregado = new Map<string, number>();
  for (const e of eventos) {
    if (!saldoAtualPorEmpregado.has(e.empregado_id)) saldoAtualPorEmpregado.set(e.empregado_id, e.saldo_apos);
  }

  const empregadoIds = [...saldoAtualPorEmpregado.keys()];
  const { data: empregadosData } = await ctx.client.from("empregado").select("id, matricula, nome").in("id", empregadoIds);
  const mapaEmpregados = new Map((empregadosData as Array<{ id: string; matricula: string; nome: string }> | null ?? []).map((e) => [e.id, e]));

  const saldos: SaldoProvisaoEmpregado[] = [];
  for (const [empregadoId, saldo] of saldoAtualPorEmpregado) {
    const empregado = mapaEmpregados.get(empregadoId);
    if (!empregado) continue;
    saldos.push({ empregado, saldo });
  }

  return { persistido: true, dados: { indicadores: calcularIndicadoresProvisao(saldos), saldos } };
}

// ---------------------------------------------------------------------
// R11 — Ausências e impacto no cálculo de benefícios. Registro simples
// (1 tabela + audit_log, sem RPC — não há múltiplos efeitos a coordenar
// como em R07/R08). A regra de benefício é parametrizável na API, não
// vive no banco.
// ---------------------------------------------------------------------

interface AusenciaRow {
  id: string;
  empregado_id: string;
  data: string;
  tipo: TipoAusencia;
  dias: number;
  criado_em: string;
}
const paraAusencia = (r: AusenciaRow): Ausencia => ({
  id: r.id,
  empregadoId: r.empregado_id,
  data: r.data,
  tipo: r.tipo,
  dias: r.dias,
  criadoEm: r.criado_em,
});

/** Registra uma ausência. Best-effort (insert + audit_log), como criarEmpenho do R22. */
export async function criarAusencia(input: {
  matricula: string;
  data: string;
  tipo: TipoAusencia;
  dias: number;
}): Promise<ResultadoPersistenciaFolha<Ausencia>> {
  const ctx = await acharEmpregado(input.matricula);
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  try {
    const { data: row, error } = await ctx.client
      .from("ausencia")
      .insert({ tenant_id: ctx.tenantId, empregado_id: ctx.empregadoId, data: input.data, tipo: input.tipo, dias: input.dias })
      .select("id, empregado_id, data, tipo, dias, criado_em")
      .single();
    if (error || !row) return { persistido: false, motivo: `Falha ao gravar ausência: ${error?.message ?? "sem retorno"}` };

    await gravarAuditoria(ctx.client, {
      tenantId: ctx.tenantId,
      acao: "CREATE",
      entidade: "ausencia",
      entidadeId: row.id,
      depois: row as unknown as Record<string, unknown>,
    });

    return { persistido: true, dados: paraAusencia(row as AusenciaRow) };
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "erro desconhecido";
    return { persistido: false, motivo: `Falha inesperada ao registrar ausência: ${mensagem}` };
  }
}

/** Primeiro e último dia (exclusivo) da competência "AAAA-MM", em "AAAA-MM-DD". */
function limitesCompetencia(competencia: string): { inicio: string; fim: string } {
  const [ano, mes] = competencia.split("-").map(Number);
  const inicio = `${competencia}-01`;
  const proximoMes = mes === 12 ? `${ano + 1}-01` : `${ano}-${String(mes + 1).padStart(2, "0")}`;
  return { inicio, fim: `${proximoMes}-01` };
}

/**
 * Calcula o impacto no benefício do mês (R11): busca as ausências da
 * competência e aplica a regra (padrão ou parcialmente sobrescrita, mesmo
 * espírito de comRegras do R01) via calcularImpactoBeneficio (motor.ts).
 */
export async function calcularImpactoBeneficioDoMes(
  matricula: string,
  competencia: string,
  regraParcial?: Partial<RegraBeneficio>
): Promise<ResultadoPersistenciaFolha<ImpactoBeneficio>> {
  const ctx = await acharEmpregado(matricula);
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { inicio, fim } = limitesCompetencia(competencia);
  const { data, error } = await ctx.client
    .from("ausencia")
    .select("id, empregado_id, data, tipo, dias, criado_em")
    .eq("tenant_id", ctx.tenantId)
    .eq("empregado_id", ctx.empregadoId)
    .gte("data", inicio)
    .lt("data", fim)
    .order("data", { ascending: true });
  if (error) return { persistido: false, motivo: error.message };

  const ausencias = (data as AusenciaRow[]).map(paraAusencia);
  const regra: RegraBeneficio = { ...regraBeneficioPadrao(), ...regraParcial };
  const { diasDescontados, valorPago, explicacao } = calcularImpactoBeneficio(regra, ausencias);

  return {
    persistido: true,
    dados: {
      empregado: { id: ctx.empregadoId, matricula, nome: ctx.nome },
      competencia,
      regra,
      ausencias,
      diasDescontados,
      valorPago,
      explicacao,
    },
  };
}

// ---------------------------------------------------------------------
// R02 — Certidão de tempo de serviço, integrada ao módulo de frequência
// (ausência, R11): busca as ausências INJUSTIFICADA do empregado dentro
// do período [dataAdmissao, dataReferencia] e aplica calcularCertidao-
// TempoServico (motor.ts). Cada emissão é gravada (histórico imutável).
// ---------------------------------------------------------------------

interface CertidaoRow {
  id: string;
  empregado_id: string;
  data_admissao: string;
  data_referencia: string;
  dias_corridos: number;
  dias_descontados: number;
  dias_liquidos: number;
  tempo_formatado: string;
  criado_em: string;
}

/**
 * Emite e grava uma certidão de tempo de serviço. Não é best-effort: se
 * a gravação falhar, `persistido: false` — a certidão não existe até
 * estar no histórico (evidência exigida pelo requisito).
 */
export async function emitirCertidaoTempoServico(
  matricula: string,
  dataAdmissao: string,
  dataReferencia: string
): Promise<ResultadoPersistenciaFolha<CertidaoTempoServico>> {
  const ctx = await acharEmpregado(matricula);
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data, error } = await ctx.client
    .from("ausencia")
    .select("id, empregado_id, data, tipo, dias, criado_em")
    .eq("tenant_id", ctx.tenantId)
    .eq("empregado_id", ctx.empregadoId)
    .eq("tipo", "INJUSTIFICADA")
    .gte("data", dataAdmissao)
    .lte("data", dataReferencia)
    .order("data", { ascending: true });
  if (error) return { persistido: false, motivo: error.message };

  const ausenciasConsideradas = (data as AusenciaRow[]).map(paraAusencia);
  const { diasCorridos, diasDescontados, diasLiquidos, tempoFormatado } = calcularCertidaoTempoServico(
    dataAdmissao,
    dataReferencia,
    ausenciasConsideradas
  );

  try {
    const { data: row, error: erroInsert } = await ctx.client
      .from("certidao_tempo_servico")
      .insert({
        tenant_id: ctx.tenantId,
        empregado_id: ctx.empregadoId,
        data_admissao: dataAdmissao,
        data_referencia: dataReferencia,
        dias_corridos: diasCorridos,
        dias_descontados: diasDescontados,
        dias_liquidos: diasLiquidos,
        tempo_formatado: tempoFormatado,
      })
      .select("id, empregado_id, data_admissao, data_referencia, dias_corridos, dias_descontados, dias_liquidos, tempo_formatado, criado_em")
      .single();
    if (erroInsert || !row) {
      return { persistido: false, motivo: `Falha ao gravar certidão: ${erroInsert?.message ?? "sem retorno"}` };
    }

    await gravarAuditoria(ctx.client, {
      tenantId: ctx.tenantId,
      acao: "CREATE",
      entidade: "certidao_tempo_servico",
      entidadeId: row.id,
      depois: row as unknown as Record<string, unknown>,
    });

    const certidaoRow = row as CertidaoRow;
    return {
      persistido: true,
      dados: {
        id: certidaoRow.id,
        empregado: { id: ctx.empregadoId, matricula, nome: ctx.nome },
        dataAdmissao: certidaoRow.data_admissao,
        dataReferencia: certidaoRow.data_referencia,
        diasCorridos: certidaoRow.dias_corridos,
        diasDescontados: certidaoRow.dias_descontados,
        diasLiquidos: certidaoRow.dias_liquidos,
        tempoFormatado: certidaoRow.tempo_formatado,
        ausenciasConsideradas,
        criadoEm: certidaoRow.criado_em,
      },
    };
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "erro desconhecido";
    return { persistido: false, motivo: `Falha inesperada ao emitir certidão: ${mensagem}` };
  }
}

/** Lista todas as certidões já emitidas (histórico) — a tela /r02 mostra isso como "Certidões emitidas". */
export async function listarCertidoesTempoServico(): Promise<ResultadoPersistenciaFolha<CertidaoTempoServico[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data: rows, error } = await ctx.client
    .from("certidao_tempo_servico")
    .select("id, empregado_id, data_admissao, data_referencia, dias_corridos, dias_descontados, dias_liquidos, tempo_formatado, criado_em")
    .eq("tenant_id", ctx.tenantId)
    .order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const certidoes = rows as CertidaoRow[];
  if (certidoes.length === 0) return { persistido: true, dados: [] };

  const empregadoIds = [...new Set(certidoes.map((c) => c.empregado_id))];
  const { data: empregadosData } = await ctx.client.from("empregado").select("id, matricula, nome").in("id", empregadoIds);
  const mapaEmpregados = new Map((empregadosData as Array<{ id: string; matricula: string; nome: string }> | null ?? []).map((e) => [e.id, e]));

  const lista: CertidaoTempoServico[] = [];
  for (const c of certidoes) {
    const empregado = mapaEmpregados.get(c.empregado_id);
    if (!empregado) continue;
    lista.push({
      id: c.id,
      empregado,
      dataAdmissao: c.data_admissao,
      dataReferencia: c.data_referencia,
      diasCorridos: c.dias_corridos,
      diasDescontados: c.dias_descontados,
      diasLiquidos: c.dias_liquidos,
      tempoFormatado: c.tempo_formatado,
      ausenciasConsideradas: [], // não recarregado na listagem — só no detalhe da emissão
      criadoEm: c.criado_em,
    });
  }
  return { persistido: true, dados: lista };
}
