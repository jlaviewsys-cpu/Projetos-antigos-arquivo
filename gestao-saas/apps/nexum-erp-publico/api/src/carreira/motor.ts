// api/src/carreira/motor.ts — R45: carreira e mobilidade interna.
// Elegibilidade de progressão calculada a partir do tempo real decorrido no nível atual,
// contra o tempoMinimoMeses definido no plano (dado arbitrário, cláusula 5.5) — nunca fixo.
import type { ResultadoElegibilidadeProgressao } from "@gestao/types";

export function calcularMesesNoNivel(dataInicioNivelISO: string, hojeISO: string): number {
  const inicio = new Date(dataInicioNivelISO + "T00:00:00");
  const hoje = new Date(hojeISO + "T00:00:00");
  return (hoje.getFullYear() - inicio.getFullYear()) * 12 + (hoje.getMonth() - inicio.getMonth());
}

export function avaliarElegibilidadeProgressao(mesesNoNivel: number, tempoMinimoMeses: number, existeProximoNivel: boolean): ResultadoElegibilidadeProgressao {
  if (!existeProximoNivel) {
    return { elegivel: false, motivo: "Já está no último nível do plano de carreira — não há progressão." };
  }
  if (mesesNoNivel < tempoMinimoMeses) {
    return {
      elegivel: false,
      motivo: `Faltam ${tempoMinimoMeses - mesesNoNivel} mês(es) para completar o tempo mínimo de permanência (${tempoMinimoMeses} meses) — está há ${mesesNoNivel}.`,
    };
  }
  return { elegivel: true, motivo: `Tempo mínimo de permanência cumprido (${mesesNoNivel}/${tempoMinimoMeses} meses) — elegível para progressão.` };
}
