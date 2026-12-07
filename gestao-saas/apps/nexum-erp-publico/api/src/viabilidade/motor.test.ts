// api/src/viabilidade/motor.test.ts — R19: viabilidade econômica (VPL/TIR/Payback).
import { describe, it, expect } from "vitest";
import {
  calcularPaybackDescontado,
  calcularPaybackSimples,
  calcularTIR,
  calcularVPL,
  calcularViabilidadeInvestimento,
} from "./motor.js";

describe("calcularVPL (R19)", () => {
  it("calcula o VPL de um investimento simples com um único fluxo", () => {
    // -1000 hoje, +1100 daqui a 1 período, TMA 10% => VPL = -1000 + 1100/1.1 = 0
    const vpl = calcularVPL(1000, [1100], 0.1);
    expect(vpl).toBe(0);
  });

  it("VPL positivo quando os fluxos superam o investimento descontado", () => {
    const vpl = calcularVPL(1000, [600, 600, 600], 0.1);
    expect(vpl).toBeGreaterThan(0);
  });

  it("VPL negativo quando os fluxos não cobrem o investimento", () => {
    const vpl = calcularVPL(1000, [100, 100], 0.1);
    expect(vpl).toBeLessThan(0);
  });
});

describe("calcularTIR (R19)", () => {
  it("encontra a TIR exata de um fluxo único (a taxa que zera o VPL)", () => {
    // -1000 hoje, +1100 daqui a 1 período => TIR = 10%
    const tir = calcularTIR(1000, [1100]);
    expect(tir).not.toBeNull();
    expect(tir!).toBeCloseTo(0.1, 4);
  });

  it("retorna null quando o investimento nunca gera nenhum retorno (VPL sempre negativo)", () => {
    const tir = calcularTIR(1000, [0, 0, 0]);
    expect(tir).toBeNull();
  });

  it("TIR mais alta para o mesmo investimento com fluxos maiores", () => {
    const tirBaixa = calcularTIR(1000, [1050]);
    const tirAlta = calcularTIR(1000, [1500]);
    expect(tirAlta!).toBeGreaterThan(tirBaixa!);
  });
});

describe("calcularPaybackSimples (R19)", () => {
  it("calcula o payback exato quando o fluxo é constante", () => {
    // -1000, +500/período => paga em exatamente 2 períodos
    const payback = calcularPaybackSimples(1000, [500, 500, 500]);
    expect(payback).toBe(2);
  });

  it("calcula o payback fracionário dentro do período em que o saldo vira positivo", () => {
    // -1000, +400, +400, +400 => após 2 períodos faltam 200; 200/400 = 0.5
    const payback = calcularPaybackSimples(1000, [400, 400, 400]);
    expect(payback).toBe(2.5);
  });

  it("retorna null quando o investimento nunca se paga", () => {
    const payback = calcularPaybackSimples(1000, [100, 100]);
    expect(payback).toBeNull();
  });
});

describe("calcularPaybackDescontado (R19)", () => {
  it("payback descontado é sempre maior ou igual ao payback simples (mesmos fluxos)", () => {
    const fluxos = [400, 400, 400, 400];
    const simples = calcularPaybackSimples(1000, fluxos)!;
    const descontado = calcularPaybackDescontado(1000, fluxos, 0.1)!;
    expect(descontado).toBeGreaterThanOrEqual(simples);
  });

  it("retorna null quando os fluxos descontados nunca cobrem o investimento", () => {
    const payback = calcularPaybackDescontado(1000, [100, 100], 0.1);
    expect(payback).toBeNull();
  });
});

describe("calcularViabilidadeInvestimento (R19)", () => {
  it("marca como viável quando VPL > 0 e TIR acima da TMA", () => {
    const r = calcularViabilidadeInvestimento(1000, [600, 600, 600], 0.1);
    expect(r.vpl).toBeGreaterThan(0);
    expect(r.viavel).toBe(true);
    expect(r.explicacao).toMatch(/VIÁVEL/);
  });

  it("marca como não viável quando VPL <= 0", () => {
    const r = calcularViabilidadeInvestimento(1000, [100, 100], 0.1);
    expect(r.viavel).toBe(false);
    expect(r.explicacao).toMatch(/NÃO VIÁVEL/);
  });

  it("a MESMA premissa de fluxo produz veredito diferente conforme a TMA (parametrização)", () => {
    const fluxos = [1050];
    const comTmaBaixa = calcularViabilidadeInvestimento(1000, fluxos, 0.02);
    const comTmaAlta = calcularViabilidadeInvestimento(1000, fluxos, 0.2);
    expect(comTmaBaixa.viavel).toBe(true);
    expect(comTmaAlta.viavel).toBe(false);
  });
});
