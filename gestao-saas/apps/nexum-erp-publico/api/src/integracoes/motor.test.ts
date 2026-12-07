import { describe, expect, it } from "vitest";
import { decidirExecucaoSimulada, validarConfiguracao } from "./motor.js";

describe("validarConfiguracao (R51 — motor de integrações plugável)", () => {
  it("HTTP_WEBHOOK exige url", () => {
    const r = validarConfiguracao("HTTP_WEBHOOK", {});
    expect(r.valido).toBe(false);
    expect(r.motivo).toMatch(/url/);
  });

  it("HTTP_WEBHOOK rejeita url mal formada", () => {
    const r = validarConfiguracao("HTTP_WEBHOOK", { url: "isso-nao-e-uma-url" });
    expect(r.valido).toBe(false);
  });

  it("HTTP_WEBHOOK aceita url válida", () => {
    const r = validarConfiguracao("HTTP_WEBHOOK", { url: "https://exemplo.gov.br/webhook" });
    expect(r.valido).toBe(true);
  });

  it("SIMULADO exige taxaSucesso numérica entre 0 e 1", () => {
    expect(validarConfiguracao("SIMULADO", {}).valido).toBe(false);
    expect(validarConfiguracao("SIMULADO", { taxaSucesso: 1.5 }).valido).toBe(false);
    expect(validarConfiguracao("SIMULADO", { taxaSucesso: "0.9" }).valido).toBe(false);
    expect(validarConfiguracao("SIMULADO", { taxaSucesso: 0.9 }).valido).toBe(true);
  });

  it("rejeita tipo desconhecido", () => {
    // @ts-expect-error testando entrada inválida de propósito
    const r = validarConfiguracao("FTP_LEGADO", {});
    expect(r.valido).toBe(false);
    expect(r.motivo).toMatch(/desconhecido/i);
  });
});

describe("decidirExecucaoSimulada (R51 — driver simulado)", () => {
  it("é determinístico: o MESMO payload e a MESMA taxa sempre dão o mesmo resultado", () => {
    const payload = { protocolo: "ABC-123", valor: 500 };
    const r1 = decidirExecucaoSimulada(payload, 0.7);
    const r2 = decidirExecucaoSimulada(payload, 0.7);
    expect(r1).toBe(r2);
  });

  it("taxaSucesso 0 nunca dá sucesso, independente do payload", () => {
    expect(decidirExecucaoSimulada({ a: 1 }, 0)).toBe(false);
    expect(decidirExecucaoSimulada({ b: "qualquer coisa" }, 0)).toBe(false);
  });

  it("taxaSucesso 1 sempre dá sucesso, independente do payload", () => {
    expect(decidirExecucaoSimulada({ a: 1 }, 1)).toBe(true);
    expect(decidirExecucaoSimulada({ b: "qualquer coisa" }, 1)).toBe(true);
  });

  it("payloads diferentes podem produzir resultados diferentes com a mesma taxa intermediária (não é hardcoded)", () => {
    const resultados = new Set(
      Array.from({ length: 20 }, (_, i) => decidirExecucaoSimulada({ i }, 0.5))
    );
    expect(resultados.size).toBe(2); // apareceu true e false na amostra
  });
});
