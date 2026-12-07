import { describe, expect, it } from "vitest";
import { avaliarAssinatura } from "./motor.js";

describe("avaliarAssinatura (R06)", () => {
  it("permite assinatura quando ainda não existe uma do mesmo papel", () => {
    expect(avaliarAssinatura("EMPREGADO", false).permitido).toBe(true);
  });

  it("bloqueia segunda assinatura do mesmo papel (EMPREGADO)", () => {
    const r = avaliarAssinatura("EMPREGADO", true);
    expect(r.permitido).toBe(false);
    expect(r.motivo).toMatch(/empregado/i);
  });

  it("bloqueia segunda assinatura do mesmo papel (CHEFIA)", () => {
    const r = avaliarAssinatura("CHEFIA", true);
    expect(r.permitido).toBe(false);
    expect(r.motivo).toMatch(/chefia/i);
  });

  it("papeis diferentes nao se bloqueiam entre si (permitido avaliado por papel)", () => {
    expect(avaliarAssinatura("CHEFIA", false).permitido).toBe(true);
  });
});
