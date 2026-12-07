import { describe, expect, it } from "vitest";
import type { RegistroAcesso } from "@gestao/types";
import { calcularEstatisticas } from "./motor.js";

function registro(duracaoMs: number, status = 200): RegistroAcesso {
  return { metodo: "GET", caminho: "/api/teste", status, duracaoMs, papelAcesso: null, ocorridoEm: new Date().toISOString() };
}

describe("calcularEstatisticas (R36)", () => {
  it("retorna zeros para lista vazia", () => {
    expect(calcularEstatisticas([])).toEqual({ totalRequisicoes: 0, mediaMs: 0, p95Ms: 0, minMs: 0, maxMs: 0, taxaErroPct: 0 });
  });

  it("calcula média, min e max corretamente", () => {
    const r = calcularEstatisticas([registro(10), registro(20), registro(30)]);
    expect(r.mediaMs).toBe(20);
    expect(r.minMs).toBe(10);
    expect(r.maxMs).toBe(30);
    expect(r.totalRequisicoes).toBe(3);
  });

  it("calcula taxa de erro a partir de status >= 400", () => {
    const r = calcularEstatisticas([registro(10, 200), registro(10, 404), registro(10, 200), registro(10, 500)]);
    expect(r.taxaErroPct).toBe(50);
  });

  it("p95 é sensível à distribuição real (não hardcoded)", () => {
    const duracoesBaixas = Array.from({ length: 100 }, (_, i) => registro(i + 1));
    const duracoesAltas = Array.from({ length: 100 }, (_, i) => registro((i + 1) * 10));
    expect(calcularEstatisticas(duracoesBaixas).p95Ms).not.toBe(calcularEstatisticas(duracoesAltas).p95Ms);
  });

  it("p95 fica próximo do topo da distribuição ordenada", () => {
    const registros = Array.from({ length: 100 }, (_, i) => registro(i + 1)); // 1..100
    const r = calcularEstatisticas(registros);
    expect(r.p95Ms).toBeGreaterThan(90);
    expect(r.p95Ms).toBeLessThanOrEqual(100);
  });
});
