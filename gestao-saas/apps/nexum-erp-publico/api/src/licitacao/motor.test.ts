// api/src/licitacao/motor.test.ts — R43: licitação e pregão eletrônico interno.
import { describe, it, expect } from "vitest";
import type { ItemLicitacao, Lance, Licitacao } from "@gestao/types";
import { avaliarLance, montarAta } from "./motor.js";

describe("avaliarLance (R43)", () => {
  it("aceita o primeiro lance do item, qualquer que seja o valor", () => {
    const r = avaliarLance(null, 10_000);
    expect(r.aceito).toBe(true);
    expect(r.menorLanceAtual).toBe(10_000);
  });

  it("aceita um lance menor que o vigente (regra decrescente do pregão)", () => {
    const r = avaliarLance(10_000, 9_500);
    expect(r.aceito).toBe(true);
    expect(r.menorLanceAtual).toBe(9_500);
  });

  it("rejeita um lance maior ou igual ao vigente", () => {
    const r = avaliarLance(9_500, 9_800);
    expect(r.aceito).toBe(false);
    expect(r.menorLanceAtual).toBe(9_500); // não muda
    expect(r.motivo).toMatch(/REJEITADO/);
  });

  it("rejeita um lance igual ao vigente (precisa ser estritamente menor)", () => {
    const r = avaliarLance(9_500, 9_500);
    expect(r.aceito).toBe(false);
  });

  it("a MESMA sequência de lances produz resultados diferentes conforme o lance vigente (parametrização)", () => {
    const comVigenteAlto = avaliarLance(20_000, 15_000);
    const comVigenteBaixo = avaliarLance(10_000, 15_000);
    expect(comVigenteAlto.aceito).toBe(true);
    expect(comVigenteBaixo.aceito).toBe(false);
  });
});

describe("montarAta (R43)", () => {
  const licitacao: Licitacao = {
    id: "lic-1",
    numero: "PE-2026-001",
    objeto: "Aquisição de material de escritório",
    modalidade: "Pregão Eletrônico",
    status: "ENCERRADA",
    dataAbertura: "2026-07-01",
    itens: [],
    criadoEm: "2026-07-01T00:00:00Z",
  };
  const itens: ItemLicitacao[] = [
    { id: "item-1", descricao: "Papel A4 (resma)", quantidade: 100, valorEstimado: 2_000 },
    { id: "item-2", descricao: "Toner", quantidade: 10, valorEstimado: 3_000 },
  ];

  it("identifica o vencedor de cada item como o menor lance recebido", () => {
    const lancesPorItem: Record<string, Lance[]> = {
      "item-1": [
        { id: "l1", itemId: "item-1", fornecedor: "Fornecedor A", valor: 1_800, criadoEm: "2026-07-01T10:00:00Z" },
        { id: "l2", itemId: "item-1", fornecedor: "Fornecedor B", valor: 1_700, criadoEm: "2026-07-01T10:05:00Z" },
      ],
    };
    const ata = montarAta(licitacao, itens, lancesPorItem);
    const item1 = ata.itensComLances.find((i) => i.item.id === "item-1")!;
    expect(item1.vencedor).toEqual({ fornecedor: "Fornecedor B", valor: 1_700 });
    expect(item1.lances[0].valor).toBe(1_700); // ordenado do menor pro maior
  });

  it("item sem lance conta pelo valor estimado (sem economia nesse item)", () => {
    const ata = montarAta(licitacao, itens, {});
    expect(ata.valorTotalArrematado).toBe(ata.valorTotalEstimado);
    expect(ata.economiaGerada).toBe(0);
  });

  it("calcula a economia gerada corretamente quando há vencedores", () => {
    const lancesPorItem: Record<string, Lance[]> = {
      "item-1": [{ id: "l1", itemId: "item-1", fornecedor: "Fornecedor A", valor: 1_700, criadoEm: "2026-07-01T10:00:00Z" }],
      "item-2": [{ id: "l2", itemId: "item-2", fornecedor: "Fornecedor B", valor: 2_600, criadoEm: "2026-07-01T10:00:00Z" }],
    };
    const ata = montarAta(licitacao, itens, lancesPorItem);
    expect(ata.valorTotalEstimado).toBe(5_000);
    expect(ata.valorTotalArrematado).toBe(4_300);
    expect(ata.economiaGerada).toBe(700);
  });
});
