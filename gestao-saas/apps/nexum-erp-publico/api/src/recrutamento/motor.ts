// api/src/recrutamento/motor.ts — R44: recrutamento e seleção.
// Máquina de estados da candidatura aplicada no código (não em CHECK), mesmo padrão do R43:
// INSCRITO → (APROVADO_TRIAGEM | REPROVADO_TRIAGEM) → (SELECIONADO | NAO_SELECIONADO) → ADMITIDO.
// Decisões negativas (reprovar/não selecionar) exigem motivo — explicabilidade obrigatória.
import type { ResultadoTransicaoCandidatura, StatusCandidatura } from "@gestao/types";

const TRANSICOES_PERMITIDAS: Record<StatusCandidatura, StatusCandidatura[]> = {
  INSCRITO: ["APROVADO_TRIAGEM", "REPROVADO_TRIAGEM"],
  APROVADO_TRIAGEM: ["SELECIONADO", "NAO_SELECIONADO"],
  REPROVADO_TRIAGEM: [],
  SELECIONADO: ["ADMITIDO"],
  NAO_SELECIONADO: [],
  ADMITIDO: [],
};

const STATUS_NEGATIVOS: StatusCandidatura[] = ["REPROVADO_TRIAGEM", "NAO_SELECIONADO"];

export function avaliarTransicaoCandidatura(statusAtual: StatusCandidatura, statusNovo: StatusCandidatura, motivo?: string): ResultadoTransicaoCandidatura {
  const permitidos = TRANSICOES_PERMITIDAS[statusAtual];
  if (!permitidos.includes(statusNovo)) {
    return { permitido: false, motivo: `Candidatura está em ${statusAtual} — não é possível ir para ${statusNovo} a partir daí.` };
  }
  if (STATUS_NEGATIVOS.includes(statusNovo) && !motivo?.trim()) {
    return { permitido: false, motivo: `Para mover a candidatura para ${statusNovo} é obrigatório informar o motivo.` };
  }
  return { permitido: true, motivo: `Transição de ${statusAtual} para ${statusNovo} permitida.` };
}
