import { describe, expect, it } from "vitest";
import { calcularNotaFinal, validarCriterios } from "./motor.js";

describe("validarCriterios (R10)", () => {
  it("bloqueia lista vazia", () => {
    expect(validarCriterios([]).valido).toBe(false);
  });

  it("bloqueia nota fora do intervalo 0-10", () => {
    expect(validarCriterios([{ nome: "Pontualidade", nota: 11, peso: 1 }]).valido).toBe(false);
    expect(validarCriterios([{ nome: "Pontualidade", nota: -1, peso: 1 }]).valido).toBe(false);
  });

  it("bloqueia peso zero ou negativo", () => {
    expect(validarCriterios([{ nome: "Pontualidade", nota: 8, peso: 0 }]).valido).toBe(false);
  });

  it("aceita critérios válidos", () => {
    expect(validarCriterios([{ nome: "Pontualidade", nota: 8, peso: 1 }]).valido).toBe(true);
  });
});

describe("calcularNotaFinal (R10)", () => {
  it("média simples quando os pesos são iguais", () => {
    const nota = calcularNotaFinal([
      { nome: "A", nota: 8, peso: 1 },
      { nome: "B", nota: 6, peso: 1 },
    ]);
    expect(nota).toBe(7);
  });

  it("pondera corretamente quando os pesos são diferentes", () => {
    const nota = calcularNotaFinal([
      { nome: "A", nota: 10, peso: 3 },
      { nome: "B", nota: 4, peso: 1 },
    ]);
    expect(nota).toBe(8.5); // (10*3 + 4*1) / 4
  });

  it("os MESMOS criterios com pesos diferentes produzem notas diferentes (nao hardcoded)", () => {
    const criteriosA = [{ nome: "A", nota: 10, peso: 1 }, { nome: "B", nota: 0, peso: 1 }];
    const criteriosB = [{ nome: "A", nota: 10, peso: 3 }, { nome: "B", nota: 0, peso: 1 }];
    expect(calcularNotaFinal(criteriosA)).not.toBe(calcularNotaFinal(criteriosB));
  });
});
