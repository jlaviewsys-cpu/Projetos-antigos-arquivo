// api/src/contratos/motor.ts — R23: contrato com reajuste por índice e alerta
// de vencimento. Puro, sem I/O — testável isoladamente da busca no banco.
import type { MarcoContratual } from "@gestao/types";

const r2 = (n: number) => Math.round(n * 100) / 100;
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (v: string) => new Date(v + "T00:00:00").toLocaleDateString("pt-BR");

/** Aplica um reajuste percentual (ex.: IPC-FIPE informado na hora) sobre o valor atual. */
export function aplicarReajuste(valorAtual: number, percentualIndice: number): number {
  return r2(valorAtual * (1 + percentualIndice));
}

/** Dias corridos até o vencimento a partir da data de referência — negativo se já venceu. */
export function calcularDiasParaVencer(dataVencimento: string, dataReferencia: string): number {
  const venc = new Date(dataVencimento + "T00:00:00").getTime();
  const ref = new Date(dataReferencia + "T00:00:00").getTime();
  return Math.round((venc - ref) / 86_400_000);
}

export interface ResultadoAlerta {
  emAlerta: boolean;
  mensagemAlerta: string;
}

/**
 * Avalia o alerta de vencimento contra um limiar de dias (parametrizável,
 * mesmo espírito de RegraBeneficio/R11). Contrato vencido também dispara
 * alerta.
 */
export function avaliarAlertaVencimento(diasParaVencer: number, limiarDias: number): ResultadoAlerta {
  if (diasParaVencer < 0) {
    return { emAlerta: true, mensagemAlerta: `Contrato VENCIDO há ${Math.abs(diasParaVencer)} dia(s).` };
  }
  if (diasParaVencer <= limiarDias) {
    return {
      emAlerta: true,
      mensagemAlerta: `Alerta de vencimento — vence em ${diasParaVencer} dia(s) (dentro do limiar de ${limiarDias} dias).`,
    };
  }
  return {
    emAlerta: false,
    mensagemAlerta: `Sem alerta — vence em ${diasParaVencer} dia(s) (fora do limiar de ${limiarDias} dias).`,
  };
}

interface ReajusteParaMarco {
  percentualIndice: number;
  valorAnterior: number;
  valorNovo: number;
  dataAplicacao: string;
}

/** Monta a linha do tempo do contrato: assinatura, reajustes, alerta (se ativo) e vencimento. */
export function montarMarcosContratuais(
  dataInicio: string,
  dataVencimento: string,
  indiceReajuste: string,
  reajustes: ReajusteParaMarco[],
  dataReferencia: string,
  alerta: ResultadoAlerta
): MarcoContratual[] {
  const marcos: MarcoContratual[] = [
    { tipo: "ASSINATURA", data: dataInicio, descricao: "Assinatura do contrato." },
  ];

  for (const r of [...reajustes].sort((a, b) => (a.dataAplicacao < b.dataAplicacao ? -1 : 1))) {
    marcos.push({
      tipo: "REAJUSTE",
      data: r.dataAplicacao,
      descricao: `Reajuste de ${(r.percentualIndice * 100).toFixed(2)}% (${indiceReajuste}) — de ${brl(r.valorAnterior)} para ${brl(r.valorNovo)}.`,
    });
  }

  if (alerta.emAlerta) {
    marcos.push({ tipo: "ALERTA_VENCIMENTO", data: dataReferencia, descricao: alerta.mensagemAlerta });
  }

  marcos.push({ tipo: "VENCIMENTO", data: dataVencimento, descricao: `Vencimento do contrato em ${dataBr(dataVencimento)}.` });

  return marcos.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));
}
