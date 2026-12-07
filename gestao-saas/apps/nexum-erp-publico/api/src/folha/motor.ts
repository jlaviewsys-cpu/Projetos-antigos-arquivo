// apps/api/src/folha/motor.ts — Motor de cálculo do holerite (R01 + R05).
// Recebe empregado + apuração de ponto + regras (parametrizadas) e devolve o holerite
// com cada verba EXPLICADA (campo `regra`). Cálculo puro, determinístico e testável.

import type {
  Empregado,
  Holerite,
  HistoricoSalarial,
  IndicadoresProvisao,
  RegraBeneficio,
  SaldoProvisaoEmpregado,
  TipoAusencia,
  Verba,
} from "./tipos.js";
import { ErroFolha } from "./tipos.js";
import type { ApuracaoPonto } from "./tipos.js";
import type { RegrasFolha, FaixaINSS, FaixaIRRF } from "./regras.js";

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Contribuição previdenciária progressiva por faixas, limitada ao teto (última faixa). */
export function calcularINSS(base: number, faixas: FaixaINSS[]): number {
  if (faixas.length === 0 || base <= 0) return 0;
  const teto = faixas[faixas.length - 1].ate;
  const b = Math.min(base, teto);
  let anterior = 0,
    contrib = 0;
  for (const f of faixas) {
    const parcela = Math.min(b, f.ate) - anterior;
    if (parcela > 0) contrib += parcela * f.aliquota;
    anterior = f.ate;
    if (b <= f.ate) break;
  }
  return r2(contrib);
}

/** IRRF pelo método da faixa (alíquota da base menos parcela a deduzir). */
export function calcularIRRF(base: number, faixas: FaixaIRRF[]): { valor: number; aliquota: number } {
  if (base <= 0) return { valor: 0, aliquota: 0 };
  const faixa = faixas.find((f) => base <= f.ate) ?? faixas[faixas.length - 1];
  return { valor: Math.max(0, r2(base * faixa.aliquota - faixa.deduzir)), aliquota: faixa.aliquota };
}

export function calcularHolerite(
  empregado: Empregado,
  competencia: string,
  ponto: ApuracaoPonto,
  regras: RegrasFolha
): Holerite {
  if (!empregado?.matricula || !empregado?.nome) throw new ErroFolha("Empregado sem matrícula/nome.");
  if (!(empregado.salarioBase > 0)) throw new ErroFolha("Salário base deve ser maior que zero.");
  if (!/^\d{4}-\d{2}$/.test(competencia)) throw new ErroFolha(`Competência inválida: "${competencia}" (use AAAA-MM).`);
  if (empregado.dependentes < 0) throw new ErroFolha("Número de dependentes inválido.");

  const valorHora = empregado.salarioBase / regras.jornadaMensalHoras;
  const verbas: Verba[] = [];

  // ---------- Proventos ----------
  verbas.push({
    codigo: "001",
    descricao: "Salário base",
    tipo: "PROVENTO",
    referencia: `${regras.jornadaMensalHoras}h`,
    valor: r2(empregado.salarioBase),
    regra: "Salário contratual do mês (mensalista).",
  });

  const pctE50 = 1 + regras.percHoraExtra;
  const valExtra50 = r2(ponto.horasExtras50 * valorHora * pctE50);
  if (ponto.horasExtras50 > 0)
    verbas.push({
      codigo: "010",
      descricao: `Horas extras ${Math.round(regras.percHoraExtra * 100)}%`,
      tipo: "PROVENTO",
      referencia: `${ponto.horasExtras50}h`,
      valor: valExtra50,
      regra: `Ponto (R05): ${ponto.horasExtras50}h além da jornada × valor-hora × ${pctE50.toFixed(2)} (CCT R01).`,
    });

  const pctE100 = 1 + regras.percHoraExtraExcedente;
  const valExtra100 = r2(ponto.horasExtras100 * valorHora * pctE100);
  if (ponto.horasExtras100 > 0)
    verbas.push({
      codigo: "011",
      descricao: `Horas extras ${Math.round(regras.percHoraExtraExcedente * 100)}%`,
      tipo: "PROVENTO",
      referencia: `${ponto.horasExtras100}h`,
      valor: valExtra100,
      regra: `Ponto (R05): excedente ao limite diário × valor-hora × ${pctE100.toFixed(2)} (CCT R01).`,
    });

  const valNoturno = r2(ponto.horasNoturnas * valorHora * regras.percAdicionalNoturno);
  if (ponto.horasNoturnas > 0)
    verbas.push({
      codigo: "020",
      descricao: "Adicional noturno",
      tipo: "PROVENTO",
      referencia: `${ponto.horasNoturnas}h`,
      valor: valNoturno,
      regra: `Ponto (R05): ${ponto.horasNoturnas}h noturnas × valor-hora × ${regras.percAdicionalNoturno} (adicional).`,
    });

  // Adicionais de CCT/ACT (R01) — parametrizados
  let adicINSS = 0,
    adicIRRF = 0;
  for (const a of regras.adicionais) {
    const valor = r2(a.base === "SALARIO_BASE" ? empregado.salarioBase * (a.percentual ?? 0) : a.valorFixo ?? 0);
    if (valor === 0) continue;
    if (a.incideINSS) adicINSS += valor;
    if (a.incideIRRF) adicIRRF += valor;
    verbas.push({
      codigo: a.codigo,
      descricao: a.descricao,
      tipo: "PROVENTO",
      referencia: a.base === "SALARIO_BASE" ? `${Math.round((a.percentual ?? 0) * 100)}%` : "fixo",
      valor,
      regra: `Adicional parametrizado (R01) — ${a.origem}.`,
    });
  }

  // ---------- Faltas (desconto vindo do ponto) ----------
  const valFalta = r2(ponto.horasFaltantes * valorHora);
  if (ponto.horasFaltantes > 0)
    verbas.push({
      codigo: "500",
      descricao: "Faltas/atrasos (desconto)",
      tipo: "DESCONTO",
      referencia: `${ponto.horasFaltantes}h`,
      valor: valFalta,
      regra: `Ponto (R05): déficit de ${ponto.horasFaltantes}h × valor-hora.`,
    });

  // ---------- Bases e encargos ----------
  const proventosTributaveis = r2(
    empregado.salarioBase + valExtra50 + valExtra100 + valNoturno + adicINSS - valFalta
  );
  const baseINSS = Math.max(0, proventosTributaveis);
  const inss = calcularINSS(baseINSS, regras.inss);
  const rotuloPrev = empregado.regime === "ESTATUTARIO" ? "Previdência (RPPS)" : "INSS";
  verbas.push({
    codigo: "600",
    descricao: rotuloPrev,
    tipo: "DESCONTO",
    referencia: `base ${baseINSS.toFixed(2)}`,
    valor: inss,
    regra: `${rotuloPrev} progressivo por faixas sobre a base tributável.`,
  });

  const baseIRRFbruta = r2(empregado.salarioBase + valExtra50 + valExtra100 + valNoturno + adicIRRF - valFalta);
  const deducaoDep = r2(empregado.dependentes * regras.deducaoPorDependente);
  const baseIRRF = Math.max(0, r2(baseIRRFbruta - inss - deducaoDep));
  const { valor: irrf, aliquota } = calcularIRRF(baseIRRF, regras.irrf);
  verbas.push({
    codigo: "610",
    descricao: "IRRF",
    tipo: "DESCONTO",
    referencia: `${Math.round(aliquota * 100)}%`,
    valor: irrf,
    regra: `IRRF sobre base ${baseIRRF.toFixed(2)} (bruto − ${rotuloPrev} − ${empregado.dependentes} dep.).`,
  });

  // FGTS (informativo, só CLT)
  const baseFGTS = empregado.regime === "CLT" ? baseINSS : 0;
  const fgts = r2(baseFGTS * regras.percFGTS);
  if (empregado.regime === "CLT")
    verbas.push({
      codigo: "900",
      descricao: "FGTS (depósito, informativo)",
      tipo: "INFORMATIVA",
      referencia: `${Math.round(regras.percFGTS * 100)}%`,
      valor: fgts,
      regra: "Depósito do empregador — não desconta do líquido.",
    });

  // ---------- Totais ----------
  const totalProventos = r2(
    verbas.filter((v) => v.tipo === "PROVENTO").reduce((s, v) => s + v.valor, 0)
  );
  const totalDescontos = r2(
    verbas.filter((v) => v.tipo === "DESCONTO").reduce((s, v) => s + v.valor, 0)
  );

  return {
    empregado,
    competencia,
    verbas,
    totalProventos,
    totalDescontos,
    liquido: r2(totalProventos - totalDescontos),
    baseINSS,
    baseIRRF,
    baseFGTS,
    fgtsDepositado: fgts,
    inconsistenciasPonto: ponto.inconsistencias,
  };
}

/**
 * Resolve qual salário estava em vigor numa competência (R08 — versionamento).
 * Pura, sem I/O: recebe a trilha completa (historico_salarial) + o salário atual
 * e devolve o valor correto para a competência pedida, mesmo que seja retroativa.
 *
 * Sem histórico, o salário atual sempre valeu. Com histórico, acha a última
 * mudança cuja vigência começou em ou antes da competência pedida; se a
 * competência é anterior a toda mudança conhecida, devolve o salário que já
 * vigia antes da primeira mudança registrada.
 */
export function salarioVigenteEm(historico: HistoricoSalarial[], salarioAtual: number, competencia: string): number {
  if (historico.length === 0) return salarioAtual;
  const ordenado = [...historico].sort((a, b) => a.competenciaVigencia.localeCompare(b.competenciaVigencia));
  const aplicaveis = ordenado.filter((h) => h.competenciaVigencia <= competencia);
  if (aplicaveis.length === 0) return ordenado[0].salarioAnterior;
  return aplicaveis[aplicaveis.length - 1].salarioNovo;
}

/**
 * Traduz a mensagem de erro da RPC alterar_salario_empregado (formato
 * "CODIGO: texto legível") em { codigo, mensagem } — mesmo padrão de
 * traduzirErroRpc do R22 (cada módulo mantém a própria cópia pequena).
 */
export function traduzirErroFolha(mensagemBruta: string): { codigo: string; mensagem: string } {
  const match = /^([A-Z_]+):\s*(.+)$/s.exec(mensagemBruta);
  if (match) return { codigo: match[1], mensagem: match[2] };
  return { codigo: "ERRO_FOLHA", mensagem: mensagemBruta };
}

// ---------------------------------------------------------------------
// R07 — Férias + provisões financeiras. Fórmulas replicadas em SQL (fonte
// de verdade, dentro das RPCs acumular_provisao_ferias/programar_ferias
// em 0010_r07_provisao_ferias.sql) e aqui em TS puro — mesma "defesa em
// profundidade" que validarSaldo (R22) já usa.
// ---------------------------------------------------------------------

/** Provisão mensal: 1/12 avos + 1/3 constitucional = salário/12 × 4/3. */
export function calcularProvisaoMensal(salarioBase: number): number {
  return r2((salarioBase / 12) * (4 / 3));
}

/** Valor a pagar por N dias de férias, incluindo o 1/3 constitucional. */
export function calcularValorFerias(salarioBase: number, dias: number): number {
  return r2((salarioBase / 30) * dias * (4 / 3));
}

/** Confere se a provisão acumulada cobre o valor das férias — mesma regra da RPC. */
export function validarSaldoProvisao(saldoAtual: number, valorFerias: number): { ok: boolean; motivo?: string } {
  if (valorFerias > saldoAtual) {
    return {
      ok: false,
      motivo: `SALDO_PROVISAO_INSUFICIENTE: valor das férias (R$ ${valorFerias.toFixed(2)}) excede a provisão acumulada (R$ ${saldoAtual.toFixed(2)}). Registre o acúmulo mensal antes.`,
    };
  }
  return { ok: true };
}

/** Indicadores do dashboard de provisões — puro, mesmo padrão do calcularIndicadores (R25). */
export function calcularIndicadoresProvisao(saldos: SaldoProvisaoEmpregado[]): IndicadoresProvisao {
  return {
    totalProvisionado: r2(saldos.reduce((soma, s) => soma + s.saldo, 0)),
    quantidadeEmpregados: saldos.length,
  };
}

// ---------------------------------------------------------------------
// R11 — Ausências e impacto no cálculo de benefícios. A regra
// (RegraBeneficio) é parametrizável, mesmo espírito de RegrasFolha (R01):
// os mesmos dados de ausência produzem valores diferentes conforme a
// regra escolhida — essa é a evidência exigida ("regra parametrizada e
// impactos no cálculo").
// ---------------------------------------------------------------------

/** Regra padrão: R$ 600/mês, 22 dias úteis, só ausência INJUSTIFICADA reduz. */
export function regraBeneficioPadrao(): RegraBeneficio {
  return { valorBeneficioMensal: 600, diasUteisMes: 22, tiposQueReduzem: ["INJUSTIFICADA"] };
}

/**
 * Calcula o valor do benefício a pagar, proporcional aos dias úteis do
 * mês menos os dias de ausência que a regra define como computáveis.
 * Puro, sem I/O — testável isoladamente da busca de ausências no banco.
 */
export function calcularImpactoBeneficio(
  regra: RegraBeneficio,
  ausenciasDoMes: Array<{ tipo: TipoAusencia; dias: number }>
): { diasDescontados: number; valorPago: number; explicacao: string } {
  const diasDescontados = ausenciasDoMes
    .filter((a) => regra.tiposQueReduzem.includes(a.tipo))
    .reduce((soma, a) => soma + a.dias, 0);
  const diasPagos = Math.max(0, regra.diasUteisMes - diasDescontados);
  const valorPago = r2((regra.valorBeneficioMensal * diasPagos) / regra.diasUteisMes);

  const explicacao =
    diasDescontados > 0
      ? `Benefício de R$ ${regra.valorBeneficioMensal.toFixed(2)} pago proporcional a ${diasPagos} de ${regra.diasUteisMes} dias úteis — descontados ${diasDescontados} dia(s) de ausência computável (${regra.tiposQueReduzem.join(", ")}).`
      : `Benefício de R$ ${regra.valorBeneficioMensal.toFixed(2)} pago integralmente — nenhuma ausência computável (regra atual: ${regra.tiposQueReduzem.join(", ") || "nenhum tipo reduz"}) no mês.`;

  return { diasDescontados, valorPago, explicacao };
}

/**
 * R02 — Certidão de tempo de serviço, integrada ao módulo de frequência
 * (ausência, R11): dias de ausência INJUSTIFICADA no período não contam
 * para o tempo de serviço. Conversão para anos/meses/dias usa a
 * convenção de 30 dias por mês / 360 dias por ano (mesma usada em
 * cálculos trabalhistas/previdenciários brasileiros, ex.: aviso prévio).
 * Puro, sem I/O — testável isoladamente da busca de ausências no banco.
 */
export function calcularCertidaoTempoServico(
  dataAdmissao: string,
  dataReferencia: string,
  ausenciasInjustificadas: Array<{ dias: number }>
): { diasCorridos: number; diasDescontados: number; diasLiquidos: number; tempoFormatado: string } {
  const admissao = new Date(dataAdmissao + "T00:00:00");
  const referencia = new Date(dataReferencia + "T00:00:00");
  const diasCorridos = Math.floor((referencia.getTime() - admissao.getTime()) / 86_400_000) + 1;
  const diasDescontados = ausenciasInjustificadas.reduce((soma, a) => soma + a.dias, 0);
  const diasLiquidos = Math.max(0, diasCorridos - diasDescontados);

  const anos = Math.floor(diasLiquidos / 360);
  const restoAposAnos = diasLiquidos % 360;
  const meses = Math.floor(restoAposAnos / 30);
  const dias = restoAposAnos % 30;

  const partes: string[] = [];
  if (anos > 0) partes.push(`${anos} ano${anos === 1 ? "" : "s"}`);
  if (meses > 0) partes.push(`${meses} ${meses === 1 ? "mês" : "meses"}`);
  if (dias > 0 || partes.length === 0) partes.push(`${dias} dia${dias === 1 ? "" : "s"}`);

  const tempoFormatado = partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}`;

  return { diasCorridos, diasDescontados, diasLiquidos, tempoFormatado };
}
