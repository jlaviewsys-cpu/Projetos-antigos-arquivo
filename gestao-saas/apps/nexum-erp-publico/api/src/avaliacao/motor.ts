// api/src/avaliacao/motor.ts — R10: avaliação de desempenho do empregado (genérica) —
// diferente do R46 (instrumento DISC específico). Critérios e pesos vêm de dado arbitrário
// (cláusula 5.5); nota final é média ponderada calculada a partir dos critérios reais.
import type { CriterioAvaliacaoDesempenho, ResultadoValidacaoAvaliacao } from "@gestao/types";

export function validarCriterios(criterios: CriterioAvaliacaoDesempenho[]): ResultadoValidacaoAvaliacao {
  if (criterios.length === 0) return { valido: false, motivo: "Informe ao menos 1 critério de avaliação." };
  for (const c of criterios) {
    if (c.nota < 0 || c.nota > 10) return { valido: false, motivo: `Nota do critério "${c.nome}" deve estar entre 0 e 10.` };
    if (c.peso <= 0) return { valido: false, motivo: `Peso do critério "${c.nome}" deve ser maior que zero.` };
  }
  return { valido: true, motivo: "Critérios válidos." };
}

/** Média ponderada: soma(nota × peso) / soma(peso). */
export function calcularNotaFinal(criterios: CriterioAvaliacaoDesempenho[]): number {
  const somaPesos = criterios.reduce((s, c) => s + c.peso, 0);
  if (somaPesos === 0) return 0;
  const somaPonderada = criterios.reduce((s, c) => s + c.nota * c.peso, 0);
  return Math.round((somaPonderada / somaPesos) * 100) / 100;
}
