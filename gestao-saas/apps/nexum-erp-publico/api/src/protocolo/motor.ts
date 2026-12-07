// api/src/protocolo/motor.ts — R53: protocolo e tramitação de processos.
// Lógica pura: numeração AAAA/NNNNNN (sequencial vem de fora — contagem real de processos
// já autuados no ano, nunca hardcoded), controle de prazo e permissão de tramitação.
import type { ResultadoTramitacao, StatusPrazoProcesso, StatusProcesso } from "@gestao/types";

export function gerarNumeroProtocolo(ano: number, sequencial: number): string {
  return `${ano}/${String(sequencial).padStart(6, "0")}`;
}

/** Dias restantes até o prazo vencer — negativo significa vencido há N dias. */
export function calcularDiasRestantes(dataAutuacaoISO: string, prazoDias: number, hojeISO: string): number {
  const autuacao = new Date(dataAutuacaoISO + "T00:00:00").getTime();
  const hoje = new Date(hojeISO + "T00:00:00").getTime();
  const diasCorridos = Math.round((hoje - autuacao) / 86_400_000);
  return prazoDias - diasCorridos;
}

export function avaliarStatusPrazo(diasRestantes: number, limiarProximoDias = 5): StatusPrazoProcesso {
  if (diasRestantes < 0) return "VENCIDO";
  if (diasRestantes <= limiarProximoDias) return "PROXIMO_DO_VENCIMENTO";
  return "DENTRO_DO_PRAZO";
}

export function avaliarTramitacao(statusAtual: StatusProcesso): ResultadoTramitacao {
  if (statusAtual === "CONCLUIDO" || statusAtual === "ARQUIVADO") {
    return { permitido: false, motivo: `Processo está ${statusAtual} — não pode mais ser tramitado.` };
  }
  return { permitido: true, motivo: "Tramitação permitida." };
}

export function avaliarConclusao(statusAtual: StatusProcesso): ResultadoTramitacao {
  if (statusAtual === "CONCLUIDO" || statusAtual === "ARQUIVADO") {
    return { permitido: false, motivo: `Processo já está ${statusAtual}.` };
  }
  return { permitido: true, motivo: "Conclusão permitida." };
}
