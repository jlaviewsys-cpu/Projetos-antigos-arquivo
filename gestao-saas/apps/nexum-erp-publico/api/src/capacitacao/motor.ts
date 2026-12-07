// api/src/capacitacao/motor.ts — R09: cadastro de curso de capacitação, com inscrição
// limitada ao número de vagas — calculado a partir dos inscritos reais, nunca hardcoded.
import type { ResultadoInscricaoCurso } from "@gestao/types";

export function avaliarInscricaoCurso(vagas: number, inscritosAtuais: number, jaInscrito: boolean): ResultadoInscricaoCurso {
  if (jaInscrito) return { permitido: false, motivo: "Este empregado já está inscrito neste curso." };
  if (inscritosAtuais >= vagas) return { permitido: false, motivo: `Curso lotado (${inscritosAtuais}/${vagas} vagas preenchidas).` };
  return { permitido: true, motivo: `Vaga disponível (${inscritosAtuais + 1}/${vagas} após esta inscrição).` };
}
