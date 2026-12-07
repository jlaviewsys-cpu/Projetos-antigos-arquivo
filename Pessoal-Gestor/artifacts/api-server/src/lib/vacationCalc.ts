/**
 * Cálculo dos ciclos (períodos aquisitivos) de férias de um funcionário.
 *
 * Cada período aquisitivo tem 12 meses a partir da admissão (ou do fim do
 * ciclo anterior — os ciclos correm em sequência contínua, independente de
 * quando o gozo é efetivamente registrado). O prazo legal para conceder as
 * férias referentes a um período aquisitivo (período concessivo) vai até
 * 12 meses após o fim desse período — vencido esse prazo, a empresa deve
 * pagar as férias em dobro (art. 137 da CLT).
 */

export type NovoCicloFerias = {
  periodoAquisitivoInicio: string;
  periodoAquisitivoFim: string;
  limiteConcessivo: string;
};

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addYears(date: Date, years: number): Date {
  const d = new Date(date);
  d.setUTCFullYear(d.getUTCFullYear() + years);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

/**
 * Retorna os ciclos de período aquisitivo já completados (fim <= hoje) que
 * ainda não existem em `existingCiclosFim` (datas de fim já registradas).
 */
export function computeMissingVacationCycles(params: {
  dataAdmissao: string;
  today: Date;
  existingCiclosFim: string[];
}): NovoCicloFerias[] {
  const { dataAdmissao, today, existingCiclosFim } = params;
  const existing = new Set(existingCiclosFim);

  const novos: NovoCicloFerias[] = [];
  let inicio = new Date(`${dataAdmissao}T00:00:00Z`);

  // Segurança: limita a 40 ciclos (40 anos de casa) para evitar loop infinito.
  for (let i = 0; i < 40; i++) {
    const fim = addDays(addYears(inicio, 1), -1);
    if (fim > today) break;

    const fimIso = toIso(fim);
    if (!existing.has(fimIso)) {
      novos.push({
        periodoAquisitivoInicio: toIso(inicio),
        periodoAquisitivoFim: fimIso,
        limiteConcessivo: toIso(addYears(fim, 1)),
      });
    }
    inicio = addDays(fim, 1);
  }

  return novos;
}
