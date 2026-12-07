import { describe, expect, it } from "vitest";
import { avaliarDecisao } from "./motor.js";

describe("avaliarDecisao (R48 — segregação de funções)", () => {
  it("bloqueia quando o decisor é o próprio solicitante", () => {
    const r = avaliarDecisao("emp-1", "emp-1", true);
    expect(r.permitido).toBe(false);
    expect(r.motivo).toMatch(/segregação de funções/i);
  });

  it("aprova quando decisor é diferente do solicitante", () => {
    const r = avaliarDecisao("emp-1", "emp-2", true);
    expect(r.permitido).toBe(true);
    expect(r.motivo).toBe("Solicitação aprovada.");
  });

  it("bloqueia rejeição sem justificativa", () => {
    const r = avaliarDecisao("emp-1", "emp-2", false);
    expect(r.permitido).toBe(false);
    expect(r.motivo).toMatch(/justificativa/i);
  });

  it("bloqueia rejeição com justificativa vazia (só espaços)", () => {
    const r = avaliarDecisao("emp-1", "emp-2", false, "   ");
    expect(r.permitido).toBe(false);
    expect(r.motivo).toMatch(/justificativa/i);
  });

  it("permite rejeição com justificativa preenchida", () => {
    const r = avaliarDecisao("emp-1", "emp-2", false, "Período de férias coincide com pico operacional.");
    expect(r.permitido).toBe(true);
    expect(r.motivo).toContain("Período de férias coincide com pico operacional.");
  });

  it("segregação de funções tem precedência sobre a checagem de justificativa", () => {
    const r = avaliarDecisao("emp-1", "emp-1", false);
    expect(r.permitido).toBe(false);
    expect(r.motivo).toMatch(/segregação de funções/i);
  });
});
