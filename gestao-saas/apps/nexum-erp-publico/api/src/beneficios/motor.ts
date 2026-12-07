// api/src/beneficios/motor.ts — R47: tipos específicos de benefício (creche, assistência
// médica, estágio, SST). Cada tipo exige campos diferentes — validado no código, não em
// CHECK, para permitir mensagens específicas. Status calculado ao vivo a partir da vigência.
import type { ResultadoValidacaoBeneficio, StatusBeneficioEspecifico, TipoBeneficioEspecifico } from "@gestao/types";

export function validarBeneficio(tipo: TipoBeneficioEspecifico, valorMensal: number | null, detalhes: Record<string, unknown>): ResultadoValidacaoBeneficio {
  if (tipo === "AUXILIO_CRECHE" || tipo === "ASSISTENCIA_MEDICA") {
    if (valorMensal === null || valorMensal <= 0) {
      return { valido: false, motivo: `${tipo === "AUXILIO_CRECHE" ? "Auxílio creche" : "Assistência médica"} exige um valor mensal maior que zero.` };
    }
  }
  if (tipo === "ESTAGIO") {
    if (typeof detalhes.instituicaoEnsino !== "string" || !detalhes.instituicaoEnsino.trim()) {
      return { valido: false, motivo: "Estágio exige a instituição de ensino nos detalhes." };
    }
  }
  if (tipo === "SST") {
    if (typeof detalhes.tipoExame !== "string" || !detalhes.tipoExame.trim()) {
      return { valido: false, motivo: "SST exige o tipo de exame nos detalhes (ex.: admissional, periódico, demissional)." };
    }
  }
  return { valido: true, motivo: "Benefício válido." };
}

export function avaliarStatusBeneficio(dataInicioISO: string, dataFimISO: string | null, hojeISO: string): StatusBeneficioEspecifico {
  if (hojeISO < dataInicioISO) return "AINDA_NAO_INICIADO";
  if (dataFimISO && hojeISO > dataFimISO) return "ENCERRADO";
  return "ATIVO";
}
