// api/src/viabilidade/motor.ts — R19: viabilidade econômica de investimento
// (VPL/TIR/Payback simples e descontado). Puro, sem I/O — testável isoladamente.
const r2 = (n: number) => Math.round(n * 100) / 100 || 0; // || 0 normaliza -0 para 0
const r4 = (n: number) => Math.round(n * 10_000) / 10_000 || 0;
const r6 = (n: number) => Math.round(n * 1_000_000) / 1_000_000 || 0;
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/** VPL sem arredondamento — usado internamente pelo solver da TIR (precisão). */
function vplBruto(investimentoInicial: number, fluxosCaixa: number[], taxa: number): number {
  let vpl = -investimentoInicial;
  for (let t = 0; t < fluxosCaixa.length; t++) {
    vpl += fluxosCaixa[t] / Math.pow(1 + taxa, t + 1);
  }
  return vpl;
}

/** Valor Presente Líquido: soma dos fluxos descontados pela TMA, menos o investimento inicial. */
export function calcularVPL(investimentoInicial: number, fluxosCaixa: number[], taxa: number): number {
  return r2(vplBruto(investimentoInicial, fluxosCaixa, taxa));
}

/**
 * Taxa Interna de Retorno: a taxa que zera o VPL. Resolvida por bisseção no
 * intervalo [-99,99%, 1000%] — cobre projetos convencionais (uma saída
 * inicial seguida de entradas). Retorna `null` se o VPL não mudar de sinal
 * nesse intervalo (nenhuma raiz encontrada, ex.: todos os fluxos negativos).
 */
export function calcularTIR(investimentoInicial: number, fluxosCaixa: number[]): number | null {
  let lo = -0.9999;
  let hi = 10;
  let vplLo = vplBruto(investimentoInicial, fluxosCaixa, lo);
  const vplHi = vplBruto(investimentoInicial, fluxosCaixa, hi);
  if (vplLo === 0) return r6(lo);
  if (vplHi === 0) return r6(hi);
  if ((vplLo > 0) === (vplHi > 0)) return null; // sem mudança de sinal — sem raiz no intervalo

  for (let i = 0; i < 200; i++) {
    const meio = (lo + hi) / 2;
    const vplMeio = vplBruto(investimentoInicial, fluxosCaixa, meio);
    if (Math.abs(vplMeio) < 1e-7) return r6(meio);
    if ((vplMeio > 0) === (vplLo > 0)) {
      lo = meio;
      vplLo = vplMeio;
    } else {
      hi = meio;
    }
  }
  return r6((lo + hi) / 2);
}

/** Payback simples: quantos períodos até o fluxo de caixa acumulado (sem desconto) zerar o investimento. */
export function calcularPaybackSimples(investimentoInicial: number, fluxosCaixa: number[]): number | null {
  let saldo = -investimentoInicial;
  for (let t = 0; t < fluxosCaixa.length; t++) {
    const saldoAnterior = saldo;
    saldo += fluxosCaixa[t];
    if (saldo >= 0) {
      const fracao = fluxosCaixa[t] === 0 ? 0 : -saldoAnterior / fluxosCaixa[t];
      return r4(t + fracao);
    }
  }
  return null;
}

/** Payback descontado: mesma lógica, mas os fluxos entram trazidos a valor presente pela TMA. */
export function calcularPaybackDescontado(investimentoInicial: number, fluxosCaixa: number[], taxa: number): number | null {
  let saldo = -investimentoInicial;
  for (let t = 0; t < fluxosCaixa.length; t++) {
    const fluxoDescontado = fluxosCaixa[t] / Math.pow(1 + taxa, t + 1);
    const saldoAnterior = saldo;
    saldo += fluxoDescontado;
    if (saldo >= 0) {
      const fracao = fluxoDescontado === 0 ? 0 : -saldoAnterior / fluxoDescontado;
      return r4(t + fracao);
    }
  }
  return null;
}

export interface ResultadoViabilidade {
  vpl: number;
  tir: number | null;
  paybackSimples: number | null;
  paybackDescontado: number | null;
  viavel: boolean;
  explicacao: string;
}

/**
 * Consolida VPL, TIR e os dois paybacks, e decide a viabilidade: VPL > 0 e
 * (TIR não encontrada OU TIR acima da TMA). Toda decisão é explicada com os
 * números (cláusula 5.5) — nunca só um booleano cru.
 */
export function calcularViabilidadeInvestimento(
  investimentoInicial: number,
  fluxosCaixa: number[],
  taxaMinimaAtratividade: number
): ResultadoViabilidade {
  const vpl = calcularVPL(investimentoInicial, fluxosCaixa, taxaMinimaAtratividade);
  const tir = calcularTIR(investimentoInicial, fluxosCaixa);
  const paybackSimples = calcularPaybackSimples(investimentoInicial, fluxosCaixa);
  const paybackDescontado = calcularPaybackDescontado(investimentoInicial, fluxosCaixa, taxaMinimaAtratividade);

  const vplPositivo = vpl > 0;
  const tirAcimaDaTma = tir === null || tir > taxaMinimaAtratividade;
  const viavel = vplPositivo && tirAcimaDaTma;

  const tmaPct = (taxaMinimaAtratividade * 100).toFixed(2);
  const tirTexto = tir === null ? "não encontrada no intervalo pesquisado" : `${(tir * 100).toFixed(2)}%`;
  const explicacao = viavel
    ? `Investimento VIÁVEL — VPL de ${brl(vpl)} (positivo) descontado à TMA de ${tmaPct}%, TIR ${tirTexto}${tir !== null ? ` (acima da TMA)` : ""}.`
    : `Investimento NÃO VIÁVEL — ${!vplPositivo ? `VPL de ${brl(vpl)} (negativo ou nulo) à TMA de ${tmaPct}%` : `TIR ${tirTexto} (abaixo da TMA de ${tmaPct}%)`}.`;

  return { vpl, tir, paybackSimples, paybackDescontado, viavel, explicacao };
}
