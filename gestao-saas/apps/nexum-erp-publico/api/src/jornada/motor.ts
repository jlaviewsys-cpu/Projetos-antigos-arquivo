// api/src/jornada/motor.ts — R04: cadastro de diversas jornadas de trabalho.
// Validação da jornada informada — nunca hardcoded, o órgão define quantas jornadas quiser
// (comercial 8x5, plantão 12x36, noturno, etc.), cada uma com seus próprios horários.
import type { DiaSemana, ResultadoValidacaoJornada } from "@gestao/types";

function paraMinutos(horario: string): number | null {
  const m = horario.match(/^(\d{2}):(\d{2})$/);
  if (!m) return null;
  const [, h, min] = m;
  return Number(h) * 60 + Number(min);
}

export function validarJornada(diasSemana: DiaSemana[], horarioEntrada: string, horarioSaida: string, cargaHorariaSemanal: number): ResultadoValidacaoJornada {
  if (diasSemana.length === 0) return { valido: false, motivo: "Informe ao menos 1 dia da semana." };
  const entrada = paraMinutos(horarioEntrada);
  const saida = paraMinutos(horarioSaida);
  if (entrada === null || saida === null) return { valido: false, motivo: "Horário de entrada/saída deve estar no formato HH:MM." };
  if (saida <= entrada) return { valido: false, motivo: "Horário de saída deve ser depois do horário de entrada." };
  if (cargaHorariaSemanal <= 0) return { valido: false, motivo: "Carga horária semanal deve ser maior que zero." };
  return { valido: true, motivo: "Jornada válida." };
}
