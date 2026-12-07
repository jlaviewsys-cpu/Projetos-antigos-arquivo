// api/src/autoatendimento/motor.ts — R48: portal de autoatendimento (self-service).
// Regra central: segregação de funções — quem solicita nunca pode ser quem decide,
// e uma rejeição sempre exige justificativa (explicabilidade, cláusula 5.5).
import type { ResultadoDecisaoSolicitacao } from "@gestao/types";

export function avaliarDecisao(
  empregadoSolicitanteId: string,
  empregadoDecisorId: string,
  aprovar: boolean,
  justificativa?: string
): ResultadoDecisaoSolicitacao {
  if (empregadoSolicitanteId === empregadoDecisorId) {
    return {
      permitido: false,
      motivo: "Segregação de funções: quem fez a solicitação não pode decidir a própria solicitação — outro gestor precisa decidir.",
    };
  }
  if (!aprovar && !justificativa?.trim()) {
    return { permitido: false, motivo: "Para rejeitar uma solicitação é obrigatório informar uma justificativa." };
  }
  return {
    permitido: true,
    motivo: aprovar ? "Solicitação aprovada." : `Solicitação rejeitada: ${justificativa!.trim()}`,
  };
}
