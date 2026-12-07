import { describe, expect, it } from "vitest";
import { calcularIdade, validarDependente } from "./motor.js";

describe("validarDependente (R13)", () => {
  it("bloqueia nome vazio", () => {
    expect(validarDependente("", "2015-01-01", "FILHO").valido).toBe(false);
  });

  it("bloqueia parentesco inválido", () => {
    expect(validarDependente("Ana", "2015-01-01", "PRIMO").valido).toBe(false);
  });

  it("bloqueia data de nascimento inválida", () => {
    expect(validarDependente("Ana", "não-é-data", "FILHO").valido).toBe(false);
  });

  it("bloqueia data de nascimento no futuro", () => {
    const futuro = new Date(Date.now() + 1000 * 60 * 60 * 24 * 365).toISOString().slice(0, 10);
    expect(validarDependente("Ana", futuro, "FILHO").valido).toBe(false);
  });

  it("aceita dependente válido", () => {
    expect(validarDependente("Ana", "2015-01-01", "FILHO").valido).toBe(true);
  });
});

describe("calcularIdade (R13)", () => {
  it("calcula idade quando já fez aniversário no ano", () => {
    expect(calcularIdade("2015-01-01", new Date("2026-06-15"))).toBe(11);
  });

  it("calcula idade quando ainda não fez aniversário no ano", () => {
    expect(calcularIdade("2015-12-31", new Date("2026-06-15"))).toBe(10);
  });

  it("datas de nascimento diferentes produzem idades diferentes (não hardcoded)", () => {
    const ref = new Date("2026-06-15");
    expect(calcularIdade("2010-01-01", ref)).not.toBe(calcularIdade("2020-01-01", ref));
  });
});
