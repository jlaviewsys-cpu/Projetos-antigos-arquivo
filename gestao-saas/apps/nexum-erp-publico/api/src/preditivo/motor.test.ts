import { describe, expect, it } from "vitest";
import { calcularRegressaoLinear, classificarTendencia, projetarValores, validarSerie } from "./motor.js";
import type { PontoSerie } from "@gestao/types";

describe("validarSerie (R49)", () => {
  it("bloqueia série com menos de 2 pontos", () => {
    expect(validarSerie([]).valido).toBe(false);
    expect(validarSerie([{ periodo: "2026-01", valor: 10 }]).valido).toBe(false);
  });

  it("aceita série com 2 ou mais pontos", () => {
    expect(validarSerie([{ periodo: "2026-01", valor: 10 }, { periodo: "2026-02", valor: 12 }]).valido).toBe(true);
  });
});

describe("calcularRegressaoLinear (R49)", () => {
  it("inclinação positiva para série perfeitamente crescente", () => {
    const pontos: PontoSerie[] = [
      { periodo: "2026-01", valor: 100 },
      { periodo: "2026-02", valor: 110 },
      { periodo: "2026-03", valor: 120 },
    ];
    const { inclinacao } = calcularRegressaoLinear(pontos);
    expect(inclinacao).toBeCloseTo(10, 5);
  });

  it("inclinação negativa para série decrescente", () => {
    const pontos: PontoSerie[] = [
      { periodo: "2026-01", valor: 100 },
      { periodo: "2026-02", valor: 90 },
      { periodo: "2026-03", valor: 80 },
    ];
    expect(calcularRegressaoLinear(pontos).inclinacao).toBeCloseTo(-10, 5);
  });

  it("inclinação zero para série constante", () => {
    const pontos: PontoSerie[] = [{ periodo: "2026-01", valor: 50 }, { periodo: "2026-02", valor: 50 }, { periodo: "2026-03", valor: 50 }];
    expect(calcularRegressaoLinear(pontos).inclinacao).toBeCloseTo(0, 5);
  });
});

describe("projetarValores (R49)", () => {
  it("projeta o próximo período seguindo a tendência linear", () => {
    const pontos: PontoSerie[] = [{ periodo: "2026-01", valor: 100 }, { periodo: "2026-02", valor: 110 }, { periodo: "2026-03", valor: 120 }];
    const projecao = projetarValores(pontos, 2);
    expect(projecao).toHaveLength(2);
    expect(projecao[0]).toEqual({ periodo: "2026-04", valor: 130 });
    expect(projecao[1]).toEqual({ periodo: "2026-05", valor: 140 });
  });

  it("a MESMA quantidade de períodos futuros produz projeções diferentes conforme a série histórica (não hardcoded)", () => {
    const serieCrescente: PontoSerie[] = [{ periodo: "2026-01", valor: 10 }, { periodo: "2026-02", valor: 20 }];
    const serieDecrescente: PontoSerie[] = [{ periodo: "2026-01", valor: 10 }, { periodo: "2026-02", valor: 5 }];
    expect(projetarValores(serieCrescente, 1)[0].valor).toBeGreaterThan(20);
    expect(projetarValores(serieDecrescente, 1)[0].valor).toBeLessThan(5);
  });
});

describe("classificarTendencia (R49)", () => {
  it("CRESCENTE quando a inclinação relativa excede o limiar", () => {
    expect(classificarTendencia(10, 100)).toBe("CRESCENTE");
  });
  it("DECRESCENTE quando a inclinação relativa é bem negativa", () => {
    expect(classificarTendencia(-10, 100)).toBe("DECRESCENTE");
  });
  it("ESTAVEL quando a variação é pequena", () => {
    expect(classificarTendencia(0.5, 100)).toBe("ESTAVEL");
  });
  it("o limiar é parametrizável — a MESMA inclinação muda de classificação conforme o limiar", () => {
    expect(classificarTendencia(3, 100, 0.01)).toBe("CRESCENTE");
    expect(classificarTendencia(3, 100, 0.5)).toBe("ESTAVEL");
  });
});
