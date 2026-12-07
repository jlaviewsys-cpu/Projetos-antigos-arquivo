// api/src/disc/motor.ts — R46: avaliação comportamental (perfil DISC).
// Instrumento forced-choice: cada bloco tem 4 afirmações (uma por letra D/I/S/C); o
// respondente escolhe a que "mais" e a que "menos" o descreve. Pontuação e perfil primário
// calculados a partir das respostas reais — nunca hardcoded (cláusula 5.5).
import type { LetraDisc, PontuacaoDisc, ResultadoValidacaoDisc, RespostaBlocoDisc } from "@gestao/types";

export function validarRespostasDisc(respostas: RespostaBlocoDisc[]): ResultadoValidacaoDisc {
  if (respostas.length === 0) return { valido: false, motivo: "Informe ao menos 1 resposta." };
  for (const r of respostas) {
    if (r.maisLetra === r.menosLetra) {
      return { valido: false, motivo: `No bloco ${r.blocoIndex + 1}, "mais" e "menos" não podem ser a mesma letra.` };
    }
  }
  return { valido: true, motivo: "Respostas válidas." };
}

export function calcularPontuacaoDisc(respostas: RespostaBlocoDisc[]): PontuacaoDisc {
  const pontos: PontuacaoDisc = { D: 0, I: 0, S: 0, C: 0 };
  for (const r of respostas) {
    pontos[r.maisLetra] += 1;
    pontos[r.menosLetra] -= 1;
  }
  return pontos;
}

/** Perfil primário = letra(s) com maior pontuação — mais de uma letra em caso de empate. */
export function determinarPerfilPrimario(pontos: PontuacaoDisc): string {
  const letras: LetraDisc[] = ["D", "I", "S", "C"];
  const maximo = Math.max(...letras.map((l) => pontos[l]));
  return letras.filter((l) => pontos[l] === maximo).join("");
}
