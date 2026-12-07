// api/src/performance/motor.ts — R36: relatório de tempo de resposta a partir de um log de
// acessos real (durações medidas pelo middleware em tempo de execução — nada hardcoded,
// cláusula 5.5). Puro, sem I/O — testável isoladamente do buffer de acessos.
import type { EstatisticasResposta, RegistroAcesso } from "@gestao/types";

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Percentil por interpolação linear sobre a lista ordenada — p=95 para p95, etc. */
function percentil(valoresOrdenados: number[], p: number): number {
  if (valoresOrdenados.length === 0) return 0;
  if (valoresOrdenados.length === 1) return valoresOrdenados[0];
  const indice = (p / 100) * (valoresOrdenados.length - 1);
  const base = Math.floor(indice);
  const resto = indice - base;
  const proximo = valoresOrdenados[base + 1];
  return proximo === undefined ? valoresOrdenados[base] : valoresOrdenados[base] + resto * (proximo - valoresOrdenados[base]);
}

export function calcularEstatisticas(registros: RegistroAcesso[]): EstatisticasResposta {
  if (registros.length === 0) {
    return { totalRequisicoes: 0, mediaMs: 0, p95Ms: 0, minMs: 0, maxMs: 0, taxaErroPct: 0 };
  }
  const duracoes = registros.map((r) => r.duracaoMs).sort((a, b) => a - b);
  const media = duracoes.reduce((s, d) => s + d, 0) / duracoes.length;
  const erros = registros.filter((r) => r.status >= 400).length;

  return {
    totalRequisicoes: registros.length,
    mediaMs: r2(media),
    p95Ms: r2(percentil(duracoes, 95)),
    minMs: duracoes[0],
    maxMs: duracoes[duracoes.length - 1],
    taxaErroPct: r2((erros / registros.length) * 100),
  };
}
