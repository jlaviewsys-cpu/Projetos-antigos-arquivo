// api/src/preditivo/motor.ts — R49: dashboards preditivos.
// Regressão linear sobre uma série histórica arbitrária (cláusula 5.5) — nunca hardcoded.
// Diferente de R25/R38 (descritivos/tempo real), aqui o resultado é uma PROJEÇÃO de períodos
// futuros que ainda não aconteceram, calculada a partir da tendência real dos dados.
import type { PontoSerie, ResultadoValidacaoSerie, Tendencia } from "@gestao/types";

export function validarSerie(pontos: PontoSerie[]): ResultadoValidacaoSerie {
  if (pontos.length < 2) {
    return { valido: false, motivo: "Informe ao menos 2 pontos históricos para calcular uma tendência." };
  }
  return { valido: true, motivo: "Série válida." };
}

/** Regressão linear simples (mínimos quadrados) sobre os pontos, usando o índice (0..n-1) como eixo X. */
export function calcularRegressaoLinear(pontos: PontoSerie[]): { inclinacao: number; intercepto: number } {
  const n = pontos.length;
  const mediaX = (n - 1) / 2;
  const mediaY = pontos.reduce((soma, p) => soma + p.valor, 0) / n;

  let numerador = 0;
  let denominador = 0;
  for (let i = 0; i < n; i++) {
    numerador += (i - mediaX) * (pontos[i].valor - mediaY);
    denominador += (i - mediaX) ** 2;
  }
  const inclinacao = denominador === 0 ? 0 : numerador / denominador;
  const intercepto = mediaY - inclinacao * mediaX;
  return { inclinacao, intercepto };
}

function proximoPeriodo(periodoBaseAAAAMM: string, incrementoMeses: number): string {
  const [ano, mes] = periodoBaseAAAAMM.split("-").map(Number);
  const data = new Date(ano, mes - 1 + incrementoMeses, 1);
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}`;
}

/** Projeta N períodos futuros a partir da regressão linear da série histórica. */
export function projetarValores(pontos: PontoSerie[], periodosFuturos: number): PontoSerie[] {
  const { inclinacao, intercepto } = calcularRegressaoLinear(pontos);
  const n = pontos.length;
  const ultimoPeriodo = pontos[n - 1].periodo;
  const projecao: PontoSerie[] = [];
  for (let i = 1; i <= periodosFuturos; i++) {
    const x = n - 1 + i;
    const valor = Math.round((intercepto + inclinacao * x) * 100) / 100;
    projecao.push({ periodo: proximoPeriodo(ultimoPeriodo, i), valor });
  }
  return projecao;
}

/** Classifica a tendência pela inclinação relativa à média — parametrizável, nunca fixo. */
export function classificarTendencia(inclinacao: number, mediaValores: number, limiar = 0.02): Tendencia {
  if (mediaValores === 0) return "ESTAVEL";
  const variacaoRelativa = inclinacao / Math.abs(mediaValores);
  if (variacaoRelativa > limiar) return "CRESCENTE";
  if (variacaoRelativa < -limiar) return "DECRESCENTE";
  return "ESTAVEL";
}
