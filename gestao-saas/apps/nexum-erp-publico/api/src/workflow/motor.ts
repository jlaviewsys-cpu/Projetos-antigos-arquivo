// api/src/workflow/motor.ts — R50: motor de workflow/BPM genérico e reutilizável.
// Avança/encerra a instância conforme a decisão da etapa atual: aprovar avança para a
// próxima etapa (ou conclui, se for a última); rejeitar encerra o fluxo inteiro (exige
// justificativa). Etapas e quantidade vêm da definição — nada fixo no motor (cláusula 5.5).
import type { ResultadoAvancoWorkflow, StatusWorkflowInstancia } from "@gestao/types";

export function avaliarAvanco(
  statusAtual: StatusWorkflowInstancia,
  etapaAtualIndex: number,
  totalEtapas: number,
  aprovar: boolean,
  justificativa?: string
): ResultadoAvancoWorkflow {
  if (statusAtual !== "EM_ANDAMENTO") {
    return { permitido: false, motivo: `Fluxo já está ${statusAtual} — não é possível decidir de novo.` };
  }
  if (!aprovar && !justificativa?.trim()) {
    return { permitido: false, motivo: "Para rejeitar uma etapa é obrigatório informar uma justificativa." };
  }
  if (!aprovar) {
    return {
      permitido: true,
      motivo: `Rejeitado na etapa ${etapaAtualIndex + 1}/${totalEtapas}: ${justificativa!.trim()}`,
      novaEtapaAtual: etapaAtualIndex,
      novoStatus: "REJEITADO",
    };
  }
  const ultimaEtapa = etapaAtualIndex >= totalEtapas - 1;
  if (ultimaEtapa) {
    return {
      permitido: true,
      motivo: `Etapa ${etapaAtualIndex + 1}/${totalEtapas} aprovada — última etapa, fluxo concluído.`,
      novaEtapaAtual: etapaAtualIndex,
      novoStatus: "APROVADO",
    };
  }
  return {
    permitido: true,
    motivo: `Etapa ${etapaAtualIndex + 1}/${totalEtapas} aprovada — avança para a etapa ${etapaAtualIndex + 2}.`,
    novaEtapaAtual: etapaAtualIndex + 1,
    novoStatus: "EM_ANDAMENTO",
  };
}
