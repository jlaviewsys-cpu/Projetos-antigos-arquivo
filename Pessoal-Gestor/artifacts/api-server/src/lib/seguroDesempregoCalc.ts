import { round2 } from "./payrollCalc";
import type { MotivoDemissao } from "./terminationCalc";

// Parâmetros da Lei 7.998/1990 e da tabela de cálculo do CODEFAT.
// O piso do benefício acompanha o salário mínimo vigente no ano da
// dispensa — o valor é cadastrado em Tabelas e Faixas (tabela
// "salario_minimo") e informado pelo chamador; este é apenas o valor de
// fallback para quando nenhum cadastro for encontrado para o ano.
const SALARIO_MINIMO_FALLBACK = 1518.0;
const FAIXA1_LIMITE = 2313.74;
const FAIXA2_LIMITE = 3856.53;
const FAIXA2_PARCELA_FIXA = 1851.0;
const TETO_BENEFICIO = 2313.74;

function monthsBetween(start: Date, end: Date): number {
  return (
    (end.getFullYear() - start.getFullYear()) * 12 +
    (end.getMonth() - start.getMonth())
  );
}

export type SeguroDesempregoResult = {
  elegivel: boolean;
  motivoInelegibilidade?: string;
  parcelas: number;
  valorParcela: number;
};

/**
 * Verifica o direito ao seguro-desemprego e calcula parcelas/valor conforme
 * as regras gerais da Lei 7.998/1990. Como o sistema não mantém histórico de
 * solicitações anteriores do trabalhador, aplica-se a regra da 1ª
 * solicitação (mais restritiva: exige 12 meses trabalhados nos últimos 18
 * meses do vínculo) — a mais comumente aplicável e a exigida por padrão.
 */
export function calcSeguroDesemprego(params: {
  motivo: MotivoDemissao;
  salarioMedio: number;
  dataAdmissao: string;
  dataDemissao: string;
  salarioMinimo?: number;
}): SeguroDesempregoResult {
  const { motivo, salarioMedio } = params;
  const salarioMinimo = params.salarioMinimo ?? SALARIO_MINIMO_FALLBACK;

  if (motivo !== "dispensa_sem_justa_causa") {
    return {
      elegivel: false,
      motivoInelegibilidade:
        "O seguro-desemprego só é devido em caso de dispensa sem justa causa.",
      parcelas: 0,
      valorParcela: 0,
    };
  }

  const admissao = new Date(`${params.dataAdmissao}T00:00:00Z`);
  const demissao = new Date(`${params.dataDemissao}T00:00:00Z`);
  const mesesVinculo = monthsBetween(admissao, demissao);

  if (mesesVinculo < 12) {
    return {
      elegivel: false,
      motivoInelegibilidade:
        "É necessário ter trabalhado ao menos 12 meses nos últimos 18 meses (regra da 1ª solicitação) para ter direito ao benefício.",
      parcelas: 0,
      valorParcela: 0,
    };
  }

  const parcelas = mesesVinculo >= 24 ? 5 : 4;

  let valorParcela: number;
  if (salarioMedio <= FAIXA1_LIMITE) {
    valorParcela = salarioMedio * 0.8;
  } else if (salarioMedio <= FAIXA2_LIMITE) {
    valorParcela = (salarioMedio - FAIXA1_LIMITE) * 0.5 + FAIXA2_PARCELA_FIXA;
  } else {
    valorParcela = TETO_BENEFICIO;
  }
  valorParcela = Math.max(salarioMinimo, Math.min(valorParcela, TETO_BENEFICIO));

  return {
    elegivel: true,
    parcelas,
    valorParcela: round2(valorParcela),
  };
}
