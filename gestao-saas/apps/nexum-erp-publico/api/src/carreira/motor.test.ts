import { describe, expect, it } from "vitest";
import { avaliarElegibilidadeProgressao, calcularMesesNoNivel } from "./motor.js";

describe("calcularMesesNoNivel (R45)", () => {
  it("calcula meses inteiros entre duas datas", () => {
    expect(calcularMesesNoNivel("2026-01-15", "2026-07-15")).toBe(6);
  });

  it("zero meses no mesmo mês", () => {
    expect(calcularMesesNoNivel("2026-07-01", "2026-07-27")).toBe(0);
  });
});

describe("avaliarElegibilidadeProgressao (R45)", () => {
  it("não elegível quando não há próximo nível (último nível do plano)", () => {
    const r = avaliarElegibilidadeProgressao(24, 12, false);
    expect(r.elegivel).toBe(false);
    expect(r.motivo).toMatch(/último nível/i);
  });

  it("não elegível quando o tempo mínimo ainda não foi cumprido", () => {
    const r = avaliarElegibilidadeProgressao(5, 12, true);
    expect(r.elegivel).toBe(false);
    expect(r.motivo).toMatch(/faltam/i);
  });

  it("elegível quando o tempo mínimo foi cumprido exatamente", () => {
    expect(avaliarElegibilidadeProgressao(12, 12, true).elegivel).toBe(true);
  });

  it("elegível quando o tempo excede o mínimo", () => {
    expect(avaliarElegibilidadeProgressao(20, 12, true).elegivel).toBe(true);
  });

  it("o MESMO tempo no nível muda de elegibilidade conforme o tempoMinimoMeses do plano (parametrização)", () => {
    const planoRapido = avaliarElegibilidadeProgressao(10, 6, true);
    const planoLento = avaliarElegibilidadeProgressao(10, 24, true);
    expect(planoRapido.elegivel).toBe(true);
    expect(planoLento.elegivel).toBe(false);
  });
});
