import { round2, calcInss, calcIrrf, type TaxBracketRow } from "./payrollCalc";

export type TipoParcela13 = "primeira" | "segunda" | "integral";

export type ThirteenthCalcResult = {
  mesesTrabalhados: number;
  valorBrutoTotal: number;
  valorAdiantamento: number | null;
  baseInss: number | null;
  valorInss: number | null;
  baseIrrf: number | null;
  valorIrrf: number | null;
  valorParcela: number;
  valorLiquido: number;
};

function monthsBetween(start: Date, end: Date): number {
  return (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
}

/**
 * Calcula a parcela do 13º salário de um funcionário para o ano de
 * referência. O valor bruto total (proporcional) é 1/12 do salário por mês
 * trabalhado no ano (mês com 15+ dias conta como mês cheio).
 *
 * - "primeira": antecipação de 50% do valor bruto, sem descontos (paga até 30/11).
 * - "segunda": os 50% restantes, com todo o INSS/IRRF do 13º descontado
 *   nesta parcela (paga até 20/12).
 * - "integral": parcela única com o valor bruto total e os descontos.
 */
export function calcThirteenthSalary(params: {
  salarioBase: number;
  dataAdmissao: string;
  dataDemissao: string | null;
  anoReferencia: number;
  tipoParcela: TipoParcela13;
  inssBrackets: TaxBracketRow[];
  irrfBrackets: TaxBracketRow[];
}): ThirteenthCalcResult {
  const { salarioBase, anoReferencia, tipoParcela, inssBrackets, irrfBrackets } = params;
  const admissao = new Date(`${params.dataAdmissao}T00:00:00Z`);
  const inicioAno = new Date(Date.UTC(anoReferencia, 0, 1));
  const fimAno = params.dataDemissao
    ? new Date(`${params.dataDemissao}T00:00:00Z`)
    : new Date(Date.UTC(anoReferencia, 11, 31));

  const inicioContagem = admissao > inicioAno ? admissao : inicioAno;
  let meses = monthsBetween(inicioContagem, fimAno);
  if (fimAno.getUTCDate() >= inicioContagem.getUTCDate() || fimAno.getUTCMonth() !== inicioContagem.getUTCMonth()) {
    meses += 1;
  }
  const mesesTrabalhados = Math.min(12, Math.max(0, meses));

  const valorBrutoTotal = round2((salarioBase / 12) * mesesTrabalhados);

  if (tipoParcela === "primeira") {
    const valorParcela = round2(valorBrutoTotal / 2);
    return {
      mesesTrabalhados,
      valorBrutoTotal,
      valorAdiantamento: null,
      baseInss: null,
      valorInss: null,
      baseIrrf: null,
      valorIrrf: null,
      valorParcela,
      valorLiquido: valorParcela,
    };
  }

  const valorInss = calcInss(valorBrutoTotal, inssBrackets);
  const baseIrrf = round2(valorBrutoTotal - valorInss);
  const valorIrrf = calcIrrf(baseIrrf, irrfBrackets);

  if (tipoParcela === "segunda") {
    const valorAdiantamento = round2(valorBrutoTotal / 2);
    const valorParcela = round2(valorBrutoTotal - valorAdiantamento);
    const valorLiquido = round2(valorParcela - valorInss - valorIrrf);
    return {
      mesesTrabalhados,
      valorBrutoTotal,
      valorAdiantamento,
      baseInss: valorBrutoTotal,
      valorInss,
      baseIrrf,
      valorIrrf,
      valorParcela,
      valorLiquido,
    };
  }

  // integral (parcela única)
  const valorLiquido = round2(valorBrutoTotal - valorInss - valorIrrf);
  return {
    mesesTrabalhados,
    valorBrutoTotal,
    valorAdiantamento: null,
    baseInss: valorBrutoTotal,
    valorInss,
    baseIrrf,
    valorIrrf,
    valorParcela: valorBrutoTotal,
    valorLiquido,
  };
}
