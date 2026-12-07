// api/src/contratos/motor.test.ts — R23: contrato com reajuste e alerta de vencimento.
import { describe, it, expect } from "vitest";
import { aplicarReajuste, avaliarAlertaVencimento, calcularDiasParaVencer, montarMarcosContratuais } from "./motor.js";

describe("aplicarReajuste (R23)", () => {
  it("aplica o percentual do índice sobre o valor atual", () => {
    expect(aplicarReajuste(10_000, 0.05)).toBe(10_500);
  });

  it("a MESMA base produz valores diferentes conforme o índice informado (parametrização)", () => {
    const comIpcFipeBaixo = aplicarReajuste(10_000, 0.02);
    const comIpcFipeAlto = aplicarReajuste(10_000, 0.08);
    expect(comIpcFipeAlto).toBeGreaterThan(comIpcFipeBaixo);
  });
});

describe("calcularDiasParaVencer (R23)", () => {
  it("calcula dias positivos quando o vencimento está no futuro", () => {
    expect(calcularDiasParaVencer("2026-12-31", "2026-12-01")).toBe(30);
  });

  it("calcula dias negativos quando o contrato já venceu", () => {
    expect(calcularDiasParaVencer("2026-01-01", "2026-01-10")).toBe(-9);
  });

  it("retorna zero quando a referência é o próprio dia do vencimento", () => {
    expect(calcularDiasParaVencer("2026-07-22", "2026-07-22")).toBe(0);
  });
});

describe("avaliarAlertaVencimento (R23)", () => {
  it("não dispara alerta quando faltam mais dias que o limiar", () => {
    const r = avaliarAlertaVencimento(120, 90);
    expect(r.emAlerta).toBe(false);
  });

  it("dispara alerta quando os dias restantes estão dentro do limiar", () => {
    const r = avaliarAlertaVencimento(45, 90);
    expect(r.emAlerta).toBe(true);
    expect(r.mensagemAlerta).toMatch(/Alerta de vencimento/);
  });

  it("dispara alerta (vencido) quando os dias restantes são negativos", () => {
    const r = avaliarAlertaVencimento(-10, 90);
    expect(r.emAlerta).toBe(true);
    expect(r.mensagemAlerta).toMatch(/VENCIDO/);
  });

  it("a MESMA distância do vencimento dispara ou não alerta conforme o limiar (parametrização)", () => {
    const comLimiarApertado = avaliarAlertaVencimento(60, 30);
    const comLimiarFolgado = avaliarAlertaVencimento(60, 90);
    expect(comLimiarApertado.emAlerta).toBe(false);
    expect(comLimiarFolgado.emAlerta).toBe(true);
  });
});

describe("montarMarcosContratuais (R23)", () => {
  it("inclui assinatura e vencimento mesmo sem reajustes nem alerta", () => {
    const alerta = avaliarAlertaVencimento(200, 90);
    const marcos = montarMarcosContratuais("2026-01-01", "2026-12-31", "IPC-FIPE", [], "2026-06-01", alerta);
    expect(marcos.map((m) => m.tipo)).toEqual(["ASSINATURA", "VENCIMENTO"]);
  });

  it("inclui o marco de alerta quando o contrato está em alerta", () => {
    const alerta = avaliarAlertaVencimento(20, 90);
    const marcos = montarMarcosContratuais("2026-01-01", "2026-08-01", "IPC-FIPE", [], "2026-07-12", alerta);
    expect(marcos.some((m) => m.tipo === "ALERTA_VENCIMENTO")).toBe(true);
  });

  it("ordena os marcos cronologicamente, incluindo reajustes intermediários", () => {
    const alerta = avaliarAlertaVencimento(200, 90);
    const marcos = montarMarcosContratuais(
      "2026-01-01",
      "2027-01-01",
      "IPC-FIPE",
      [{ percentualIndice: 0.05, valorAnterior: 10_000, valorNovo: 10_500, dataAplicacao: "2026-06-01" }],
      "2026-06-15",
      alerta
    );
    expect(marcos.map((m) => m.tipo)).toEqual(["ASSINATURA", "REAJUSTE", "VENCIMENTO"]);
    expect(marcos[1].descricao).toMatch(/5\.00%/);
  });
});
