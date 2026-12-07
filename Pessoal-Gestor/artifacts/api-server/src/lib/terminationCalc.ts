import { round2, type TaxBracketRow } from "./payrollCalc";
import { calcInss, calcIrrf } from "./payrollCalc";

export type MotivoDemissao =
  | "dispensa_sem_justa_causa"
  | "dispensa_com_justa_causa"
  | "pedido_demissao"
  | "termino_contrato_experiencia"
  | "acordo_mutuo";

export type TipoAvisoPrevio = "trabalhado" | "indenizado" | "dispensado";

export type TerminationCalcResult = {
  diasAvisoPrevio: number;
  saldoSalario: number;
  avisoPrevioValor: number;
  decimoTerceiroProporcional: number;
  feriasProporcionais: number;
  tercoFerias: number;
  feriasVencidas: number;
  tercoFeriasVencidas: number;
  totalProventos: number;
  totalInss: number;
  totalIrrf: number;
  totalDescontos: number;
  totalLiquido: number;
  fgtsBaseEstimado: number;
  multaFgts: number;
};

function monthsBetween(start: Date, end: Date): number {
  return (
    (end.getFullYear() - start.getFullYear()) * 12 +
    (end.getMonth() - start.getMonth())
  );
}

/**
 * Calcula as verbas rescisórias de forma simplificada, porém realista,
 * seguindo o modelo padrão de rescisão CLT. Férias vencidas só são pagas
 * quando o funcionário completou um período aquisitivo (12 meses) sem
 * gozo registrado no sistema — como não há controle de férias gozadas,
 * assume-se ausência de período vencido em aberto quando o tempo desde a
 * admissão (ou desde o último aniversário de admissão) for inferior a 24
 * meses.
 */
export function calcTermination(params: {
  salarioBase: number;
  dataAdmissao: string;
  dataDemissao: string;
  motivo: MotivoDemissao;
  avisoPrevio: TipoAvisoPrevio;
  inssBrackets: TaxBracketRow[];
  irrfBrackets: TaxBracketRow[];
}): TerminationCalcResult {
  const { salarioBase, motivo, avisoPrevio, inssBrackets, irrfBrackets } = params;
  const admissao = new Date(`${params.dataAdmissao}T00:00:00Z`);
  const demissao = new Date(`${params.dataDemissao}T00:00:00Z`);

  const anosCompletos = Math.max(0, Math.floor(monthsBetween(admissao, demissao) / 12));
  const diasAvisoPrevio =
    avisoPrevio === "indenizado" ? Math.min(30 + anosCompletos * 3, 90) : 0;

  // Saldo de salário: dias trabalhados no mês da demissão.
  const diaDemissao = demissao.getUTCDate();
  const saldoSalario = round2((salarioBase / 30) * diaDemissao);

  const avisoPrevioValor =
    avisoPrevio === "indenizado" ? round2((salarioBase / 30) * diasAvisoPrevio) : 0;

  // Data projetada de saída, considerando aviso prévio indenizado (que
  // integra o tempo de contrato para todos os fins legais).
  const demissaoProjetada = new Date(demissao);
  demissaoProjetada.setUTCDate(demissaoProjetada.getUTCDate() + diasAvisoPrevio);

  const semDireitoAvisoOuVerbasProporcionais =
    motivo === "dispensa_com_justa_causa";

  // 13º salário proporcional: meses trabalhados no ano corrente (mês com
  // 15+ dias conta como mês cheio), incluindo a projeção do aviso.
  const anoReferencia = demissaoProjetada.getUTCFullYear();
  const inicioAno =
    admissao.getUTCFullYear() === anoReferencia
      ? admissao
      : new Date(Date.UTC(anoReferencia, 0, 1));
  let meses13 = monthsBetween(inicioAno, demissaoProjetada);
  if (demissaoProjetada.getUTCDate() >= 15) meses13 += 1;
  meses13 = Math.min(12, Math.max(0, meses13));
  const decimoTerceiroProporcional = semDireitoAvisoOuVerbasProporcionais
    ? 0
    : round2((salarioBase / 12) * meses13);

  // Férias proporcionais: meses desde o último aniversário do período
  // aquisitivo até a demissão projetada.
  let ultimoAniversario = new Date(
    Date.UTC(demissaoProjetada.getUTCFullYear(), admissao.getUTCMonth(), admissao.getUTCDate()),
  );
  if (ultimoAniversario > demissaoProjetada) {
    ultimoAniversario = new Date(
      Date.UTC(
        demissaoProjetada.getUTCFullYear() - 1,
        admissao.getUTCMonth(),
        admissao.getUTCDate(),
      ),
    );
  }
  let mesesFerias = monthsBetween(ultimoAniversario, demissaoProjetada);
  if (demissaoProjetada.getUTCDate() >= admissao.getUTCDate()) mesesFerias += 1;
  mesesFerias = Math.min(12, Math.max(0, mesesFerias));
  const feriasProporcionais = semDireitoAvisoOuVerbasProporcionais
    ? 0
    : round2((salarioBase / 12) * mesesFerias);
  const tercoFerias = round2(feriasProporcionais / 3);

  // Férias vencidas: só ocorrem se já se passou um período aquisitivo
  // completo (12 meses) sem indicação de gozo no sistema — aproximação,
  // já que não há controle de férias gozadas.
  const mesesDesdeAdmissao = monthsBetween(admissao, demissaoProjetada);
  const periodosCompletos = Math.floor(mesesDesdeAdmissao / 12);
  const temFeriasVencidas = periodosCompletos >= 2 && !semDireitoAvisoOuVerbasProporcionais;
  const feriasVencidas = temFeriasVencidas ? round2(salarioBase) : 0;
  const tercoFeriasVencidas = temFeriasVencidas ? round2(salarioBase / 3) : 0;

  // INSS e IRRF incidem sobre saldo de salário e 13º (apurados
  // separadamente, pois o 13º tem tributação exclusiva). Aviso prévio
  // indenizado e férias (indenizadas) são isentos.
  const inssSaldo = calcInss(saldoSalario, inssBrackets);
  const irrfSaldo = calcIrrf(round2(saldoSalario - inssSaldo), irrfBrackets);
  const inss13 = calcInss(decimoTerceiroProporcional, inssBrackets);
  const irrf13 = calcIrrf(round2(decimoTerceiroProporcional - inss13), irrfBrackets);

  const totalInss = round2(inssSaldo + inss13);
  const totalIrrf = round2(irrfSaldo + irrf13);
  const totalDescontos = round2(totalInss + totalIrrf);

  const totalProventos = round2(
    saldoSalario +
      avisoPrevioValor +
      decimoTerceiroProporcional +
      feriasProporcionais +
      tercoFerias +
      feriasVencidas +
      tercoFeriasVencidas,
  );
  const totalLiquido = round2(totalProventos - totalDescontos);

  // FGTS: estimativa do saldo depositado ao longo do contrato (8% do
  // salário-base por mês trabalhado), usada apenas para calcular a multa
  // rescisória — o sistema não controla os depósitos mensais reais.
  const mesesContrato = Math.max(1, monthsBetween(admissao, demissao));
  const fgtsBaseEstimado = round2(salarioBase * 0.08 * mesesContrato);
  const multaFgts =
    motivo === "dispensa_sem_justa_causa"
      ? round2(fgtsBaseEstimado * 0.4)
      : motivo === "acordo_mutuo"
        ? round2(fgtsBaseEstimado * 0.2)
        : 0;

  return {
    diasAvisoPrevio,
    saldoSalario,
    avisoPrevioValor,
    decimoTerceiroProporcional,
    feriasProporcionais,
    tercoFerias,
    feriasVencidas,
    tercoFeriasVencidas,
    totalProventos,
    totalInss,
    totalIrrf,
    totalDescontos,
    totalLiquido,
    fgtsBaseEstimado,
    multaFgts,
  };
}
