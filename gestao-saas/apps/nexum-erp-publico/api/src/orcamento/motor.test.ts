// api/src/orcamento/motor.test.ts — R16: cenário orçamentário e rolling forecast.
import { describe, it, expect } from "vitest";
import { calcularRelatorioOrcamentario, verificarSaldoOrcamentario } from "./motor.js";

describe("calcularRelatorioOrcamentario (R16)", () => {
  it("distribui o valor orçado igualmente nos 12 meses do exercício", () => {
    const r = calcularRelatorioOrcamentario(120_000, 2026, "2026-01", 1, []);
    expect(r.linhas).toHaveLength(12);
    for (const linha of r.linhas) expect(linha.orcado).toBe(10_000);
    expect(r.totalOrcado).toBe(120_000);
  });

  it("meses até a referência usam o realizado como previsto", () => {
    const realizados = [
      { competencia: "2026-01", valor: 8_000 },
      { competencia: "2026-02", valor: 11_000 },
    ];
    const r = calcularRelatorioOrcamentario(120_000, 2026, "2026-02", 1, realizados);
    const jan = r.linhas.find((l) => l.competencia === "2026-01")!;
    const fev = r.linhas.find((l) => l.competencia === "2026-02")!;
    expect(jan.previsto).toBe(8_000);
    expect(fev.previsto).toBe(11_000);
  });

  it("mês encerrado sem lançamento usa realizado = 0 como previsto", () => {
    const r = calcularRelatorioOrcamentario(120_000, 2026, "2026-03", 1, []);
    const mar = r.linhas.find((l) => l.competencia === "2026-03")!;
    expect(mar.realizado).toBe(0);
    expect(mar.previsto).toBe(0);
    expect(mar.regra).toMatch(/sem lançamento/);
  });

  it("meses futuros reprojetam o orçado mensal pelo índice (rolling forecast)", () => {
    const r = calcularRelatorioOrcamentario(120_000, 2026, "2026-01", 1.1, []);
    const dez = r.linhas.find((l) => l.competencia === "2026-12")!;
    expect(dez.orcado).toBe(10_000);
    expect(dez.previsto).toBe(11_000); // 10.000 * 1.1
    expect(dez.regra).toMatch(/rolling forecast/);
  });

  it("a MESMA base produz previsões diferentes conforme o índice (parametrização)", () => {
    const semReajuste = calcularRelatorioOrcamentario(120_000, 2026, "2026-01", 1, []);
    const comReajuste = calcularRelatorioOrcamentario(120_000, 2026, "2026-01", 1.2, []);
    const mesFuturo = "2026-06";
    const linhaSem = semReajuste.linhas.find((l) => l.competencia === mesFuturo)!;
    const linhaCom = comReajuste.linhas.find((l) => l.competencia === mesFuturo)!;
    expect(linhaCom.previsto).toBeGreaterThan(linhaSem.previsto);
    expect(linhaCom.previsto).toBe(12_000); // 10.000 * 1.2
  });

  it("soma corretamente os totais de orçado, realizado e previsto", () => {
    const realizados = [{ competencia: "2026-01", valor: 15_000 }];
    const r = calcularRelatorioOrcamentario(120_000, 2026, "2026-01", 1, realizados);
    expect(r.totalOrcado).toBe(120_000);
    expect(r.totalRealizado).toBe(15_000);
    // jan.previsto=15000 (realizado), demais 11 meses futuros com índice 1 = 10.000 cada
    expect(r.totalPrevisto).toBe(15_000 + 10_000 * 11);
  });
});

describe("verificarSaldoOrcamentario (R17)", () => {
  it("aprova a reserva quando a compra cabe no saldo disponível", () => {
    const r = verificarSaldoOrcamentario(120_000, 30_000, 10_000, 20_000);
    expect(r.bloqueada).toBe(false);
    expect(r.saldoDisponivelAntes).toBe(80_000); // 120000 - 30000 - 10000
    expect(r.saldoDisponivelDepois).toBe(60_000); // 80000 - 20000
    expect(r.motivo).toMatch(/RESERVADA/);
  });

  it("bloqueia a compra quando o valor excede o saldo disponível", () => {
    const r = verificarSaldoOrcamentario(120_000, 30_000, 10_000, 90_000);
    expect(r.bloqueada).toBe(true);
    expect(r.saldoDisponivelAntes).toBe(80_000);
    expect(r.saldoDisponivelDepois).toBe(80_000); // nada é reservado
    expect(r.motivo).toMatch(/BLOQUEADA/);
  });

  it("aprova exatamente no limite do saldo (igual, não excede)", () => {
    const r = verificarSaldoOrcamentario(100_000, 0, 0, 100_000);
    expect(r.bloqueada).toBe(false);
    expect(r.saldoDisponivelDepois).toBe(0);
  });

  it("considera o reservado (solicitações pendentes/aprovadas) no cálculo do saldo", () => {
    const semReserva = verificarSaldoOrcamentario(100_000, 0, 0, 60_000);
    const comReserva = verificarSaldoOrcamentario(100_000, 0, 50_000, 60_000);
    expect(semReserva.bloqueada).toBe(false);
    expect(comReserva.bloqueada).toBe(true); // mesma compra, mas o saldo já está mais consumido
  });

  it("a MESMA compra é bloqueada ou aprovada conforme o saldo disponível (parametrização)", () => {
    const orcamentoFolgado = verificarSaldoOrcamentario(200_000, 20_000, 0, 50_000);
    const orcamentoApertado = verificarSaldoOrcamentario(60_000, 20_000, 0, 50_000);
    expect(orcamentoFolgado.bloqueada).toBe(false);
    expect(orcamentoApertado.bloqueada).toBe(true);
  });
});
