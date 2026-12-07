import { describe, expect, it } from "vitest";
import { avaliarConclusao, avaliarStatusPrazo, avaliarTramitacao, calcularDiasRestantes, gerarNumeroProtocolo } from "./motor.js";

describe("gerarNumeroProtocolo (R53)", () => {
  it("formata ano/sequencial com 6 dígitos preenchidos com zero", () => {
    expect(gerarNumeroProtocolo(2026, 1)).toBe("2026/000001");
    expect(gerarNumeroProtocolo(2026, 42)).toBe("2026/000042");
  });

  it("a MESMA função produz números diferentes conforme o sequencial informado (não hardcoded)", () => {
    expect(gerarNumeroProtocolo(2026, 100)).not.toBe(gerarNumeroProtocolo(2026, 101));
  });
});

describe("calcularDiasRestantes (R53)", () => {
  it("prazo de 30 dias, 10 dias corridos, sobram 20", () => {
    expect(calcularDiasRestantes("2026-07-01", 30, "2026-07-11")).toBe(20);
  });

  it("dias negativos quando o prazo já passou", () => {
    expect(calcularDiasRestantes("2026-07-01", 10, "2026-07-20")).toBe(-9);
  });

  it("zero no dia exato do vencimento", () => {
    expect(calcularDiasRestantes("2026-07-01", 10, "2026-07-11")).toBe(0);
  });
});

describe("avaliarStatusPrazo (R53)", () => {
  it("VENCIDO quando dias restantes é negativo", () => {
    expect(avaliarStatusPrazo(-1)).toBe("VENCIDO");
  });

  it("PROXIMO_DO_VENCIMENTO dentro do limiar (padrão 5 dias)", () => {
    expect(avaliarStatusPrazo(5)).toBe("PROXIMO_DO_VENCIMENTO");
    expect(avaliarStatusPrazo(0)).toBe("PROXIMO_DO_VENCIMENTO");
  });

  it("DENTRO_DO_PRAZO acima do limiar", () => {
    expect(avaliarStatusPrazo(6)).toBe("DENTRO_DO_PRAZO");
  });

  it("limiar é parametrizável — o MESMO valor de dias restantes muda de status conforme o limiar", () => {
    expect(avaliarStatusPrazo(8, 10)).toBe("PROXIMO_DO_VENCIMENTO");
    expect(avaliarStatusPrazo(8, 3)).toBe("DENTRO_DO_PRAZO");
  });
});

describe("avaliarTramitacao (R53)", () => {
  it("bloqueia tramitar processo CONCLUIDO", () => {
    expect(avaliarTramitacao("CONCLUIDO").permitido).toBe(false);
  });
  it("bloqueia tramitar processo ARQUIVADO", () => {
    expect(avaliarTramitacao("ARQUIVADO").permitido).toBe(false);
  });
  it("permite tramitar ABERTO ou EM_TRAMITACAO", () => {
    expect(avaliarTramitacao("ABERTO").permitido).toBe(true);
    expect(avaliarTramitacao("EM_TRAMITACAO").permitido).toBe(true);
  });
});

describe("avaliarConclusao (R53)", () => {
  it("bloqueia concluir um processo já concluído ou arquivado", () => {
    expect(avaliarConclusao("CONCLUIDO").permitido).toBe(false);
    expect(avaliarConclusao("ARQUIVADO").permitido).toBe(false);
  });
  it("permite concluir ABERTO ou EM_TRAMITACAO", () => {
    expect(avaliarConclusao("ABERTO").permitido).toBe(true);
    expect(avaliarConclusao("EM_TRAMITACAO").permitido).toBe(true);
  });
});
