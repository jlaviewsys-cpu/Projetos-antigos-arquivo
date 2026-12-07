export type TaxBracketRow = {
  faixaOrdem: number;
  valorMinimo: number;
  valorMaximo: number | null;
  aliquota: number;
  deducao: number;
};

/**
 * Calcula o valor de INSS de forma progressiva por faixas (2024/2025/2026
 * tabelas oficiais têm o mesmo formato: soma-se, para cada faixa, a
 * diferença entre o teto da faixa e o piso anterior multiplicada pela
 * alíquota da faixa, até o salário de contribuição).
 */
export function calcInss(salarioBruto: number, brackets: TaxBracketRow[]): number {
  const sorted = [...brackets].sort((a, b) => a.faixaOrdem - b.faixaOrdem);
  let total = 0;
  let anterior = 0;

  for (const faixa of sorted) {
    const teto = faixa.valorMaximo ?? salarioBruto;
    if (salarioBruto <= anterior) break;
    const baseFaixa = Math.min(salarioBruto, teto) - anterior;
    if (baseFaixa > 0) {
      total += baseFaixa * (faixa.aliquota / 100);
    }
    anterior = teto;
  }

  return round2(total);
}

/**
 * Calcula o valor de IRRF: aplica-se a alíquota da faixa correspondente à
 * base de cálculo e subtrai-se a dedução da própria faixa (modelo de
 * alíquota efetiva usado pela Receita Federal).
 */
export function calcIrrf(baseCalculo: number, brackets: TaxBracketRow[]): number {
  const sorted = [...brackets].sort((a, b) => a.faixaOrdem - b.faixaOrdem);
  const faixa = sorted.find(
    (f) => baseCalculo >= f.valorMinimo && (f.valorMaximo == null || baseCalculo <= f.valorMaximo),
  );
  if (!faixa || faixa.aliquota === 0) return 0;
  const valor = baseCalculo * (faixa.aliquota / 100) - faixa.deducao;
  return round2(Math.max(0, valor));
}

export function calcFgts(salarioBruto: number): number {
  return round2(salarioBruto * 0.08);
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
