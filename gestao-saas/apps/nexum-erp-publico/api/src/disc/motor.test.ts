import { describe, expect, it } from "vitest";
import { calcularPontuacaoDisc, determinarPerfilPrimario, validarRespostasDisc } from "./motor.js";
import type { RespostaBlocoDisc } from "@gestao/types";

describe("validarRespostasDisc (R46)", () => {
  it("bloqueia lista vazia", () => {
    expect(validarRespostasDisc([]).valido).toBe(false);
  });

  it("bloqueia mais e menos com a mesma letra no mesmo bloco", () => {
    const r = validarRespostasDisc([{ blocoIndex: 0, maisLetra: "D", menosLetra: "D" }]);
    expect(r.valido).toBe(false);
    expect(r.motivo).toMatch(/bloco 1/i);
  });

  it("aceita respostas coerentes", () => {
    expect(validarRespostasDisc([{ blocoIndex: 0, maisLetra: "D", menosLetra: "S" }]).valido).toBe(true);
  });
});

describe("calcularPontuacaoDisc (R46)", () => {
  it("soma +1 para 'mais' e -1 para 'menos', por letra", () => {
    const respostas: RespostaBlocoDisc[] = [
      { blocoIndex: 0, maisLetra: "D", menosLetra: "S" },
      { blocoIndex: 1, maisLetra: "D", menosLetra: "C" },
    ];
    const pontos = calcularPontuacaoDisc(respostas);
    expect(pontos).toEqual({ D: 2, I: 0, S: -1, C: -1 });
  });

  it("a MESMA quantidade de blocos produz pontuações diferentes conforme as respostas (não hardcoded)", () => {
    const perfilD = calcularPontuacaoDisc([{ blocoIndex: 0, maisLetra: "D", menosLetra: "I" }]);
    const perfilC = calcularPontuacaoDisc([{ blocoIndex: 0, maisLetra: "C", menosLetra: "I" }]);
    expect(perfilD.D).toBeGreaterThan(perfilC.D);
    expect(perfilC.C).toBeGreaterThan(perfilD.C);
  });
});

describe("determinarPerfilPrimario (R46)", () => {
  it("retorna a letra com maior pontuação", () => {
    expect(determinarPerfilPrimario({ D: 5, I: 1, S: 0, C: -2 })).toBe("D");
  });

  it("retorna múltiplas letras em caso de empate", () => {
    expect(determinarPerfilPrimario({ D: 3, I: 3, S: 0, C: 0 })).toBe("DI");
  });

  it("funciona com pontuações negativas (predominância do menos negativo)", () => {
    expect(determinarPerfilPrimario({ D: -1, I: -3, S: -2, C: -4 })).toBe("D");
  });
});
