// motor.test.ts — R22. Testa as regras puras da liquidação integrada (sem banco):
// validação de saldo do empenho, montagem da partida dobrada e geração de tombamento.
// A atomicidade em si (rollback do RPC) é verificada end-to-end, não aqui — ver STATUS.md.
import { describe, it, expect } from "vitest";
import type { LiquidacaoResumo } from "@gestao/types";
import { calcularIndicadores, conferirTripleMatch, ErroR22, gerarTombamento, montarPartidas, traduzirErroRpc, validarSaldo } from "./motor.js";

describe("validarSaldo (R22)", () => {
  it("aprova quando a nota fiscal cabe no saldo do empenho", () => {
    const r = validarSaldo(5000, 0, 5000);
    expect(r.ok).toBe(true);
    expect(r.saldo).toBe(5000);
  });

  it("aprova no limite exato (nota fiscal == saldo restante)", () => {
    const r = validarSaldo(5000, 2000, 3000);
    expect(r.ok).toBe(true);
    expect(r.saldo).toBe(3000);
  });

  it("rejeita quando a nota fiscal excede o saldo em 1 centavo", () => {
    const r = validarSaldo(5000, 0, 5000.01);
    expect(r.ok).toBe(false);
    expect(r.motivo).toMatch(/^SALDO_INSUFICIENTE:/);
  });

  it("rejeita quando o empenho já está totalmente liquidado", () => {
    const r = validarSaldo(5000, 5000, 100);
    expect(r.ok).toBe(false);
    expect(r.saldo).toBe(0);
  });
});

describe("montarPartidas (R22)", () => {
  it("gera partida dobrada D Bens Móveis / C Fornecedores com o mesmo valor", () => {
    const partidas = montarPartidas(5000);
    expect(partidas).toHaveLength(2);
    const [debito, credito] = partidas;
    expect(debito.tipo).toBe("D");
    expect(credito.tipo).toBe("C");
    expect(debito.valor).toBe(credito.valor);
    const somaDebitos = partidas.filter((p) => p.tipo === "D").reduce((s, p) => s + p.valor, 0);
    const somaCreditos = partidas.filter((p) => p.tipo === "C").reduce((s, p) => s + p.valor, 0);
    expect(somaDebitos).toBe(somaCreditos);
  });

  it("rejeita valor zero ou negativo", () => {
    expect(() => montarPartidas(0)).toThrow(ErroR22);
    expect(() => montarPartidas(-10)).toThrow(ErroR22);
  });
});

describe("gerarTombamento (R22)", () => {
  it("gera no formato TOMB-{ano}-{sequencial com 4 dígitos}", () => {
    expect(gerarTombamento(2026, 1)).toBe("TOMB-2026-0001");
    expect(gerarTombamento(2026, 42)).toBe("TOMB-2026-0042");
    expect(gerarTombamento(2026, 12345)).toBe("TOMB-2026-12345");
  });

  it("rejeita sequencial menor que 1", () => {
    expect(() => gerarTombamento(2026, 0)).toThrow(ErroR22);
  });
});

describe("traduzirErroRpc (R22)", () => {
  it("separa código e mensagem quando o RPC segue o formato CODIGO: texto", () => {
    const r = traduzirErroRpc("SALDO_INSUFICIENTE: nota fiscal excede o saldo.");
    expect(r.codigo).toBe("SALDO_INSUFICIENTE");
    expect(r.mensagem).toBe("nota fiscal excede o saldo.");
  });

  it("usa código genérico quando a mensagem não segue o formato esperado", () => {
    const r = traduzirErroRpc("algo deu errado sem prefixo");
    expect(r.codigo).toBe("ERRO_LIQUIDACAO");
    expect(r.mensagem).toBe("algo deu errado sem prefixo");
  });
});

describe("calcularIndicadores (R25)", () => {
  const liquidacao = (valor: number, valorAquisicao: number): LiquidacaoResumo => ({
    id: crypto.randomUUID(),
    data: "2026-07-19",
    valor,
    notaFiscal: { id: "nf1", numero: "NF-1", fornecedor: "Fornecedor X", descricaoBem: "Bem" },
    empenho: { id: "emp1", numero: "2026NE000001" },
    lancamento: { id: "lanc1", historico: "teste", partidas: [] },
    bem: { id: "bem1", tombamento: "TOMB-2026-0001", descricao: "Bem", valorAquisicao },
  });

  it("soma valores e conta itens de uma lista vazia", () => {
    const r = calcularIndicadores([]);
    expect(r).toEqual({ totalLiquidado: 0, quantidadeLiquidacoes: 0, totalPatrimonial: 0, quantidadeBens: 0 });
  });

  it("soma valor liquidado e valor patrimonial de várias liquidações", () => {
    const r = calcularIndicadores([liquidacao(5000, 5000), liquidacao(3000, 3000)]);
    expect(r.totalLiquidado).toBe(8000);
    expect(r.totalPatrimonial).toBe(8000);
    expect(r.quantidadeLiquidacoes).toBe(2);
    expect(r.quantidadeBens).toBe(2);
  });
});

describe("conferirTripleMatch (R20)", () => {
  it("aprova sem divergência quando pedido, nota e recebimento conferem", () => {
    const r = conferirTripleMatch({ quantidade: 10, valor: 5000 }, { quantidade: 10, valor: 5000 }, { quantidade: 10, valor: 5000 });
    expect(r.divergente).toBe(false);
    expect(r.divergenteQuantidade).toBe(false);
    expect(r.divergenteValor).toBe(false);
    expect(r.detalhe).toMatch(/sem divergência/i);
  });

  it("detecta divergência de quantidade (recebido != nota)", () => {
    const r = conferirTripleMatch({ quantidade: 10, valor: 5000 }, { quantidade: 10, valor: 5000 }, { quantidade: 8, valor: 5000 });
    expect(r.divergente).toBe(true);
    expect(r.divergenteQuantidade).toBe(true);
    expect(r.divergenteValor).toBe(false);
    expect(r.detalhe).toMatch(/Quantidade recebida \(8\) difere da nota fiscal \(10\)/);
  });

  it("detecta divergência de valor (recebido != nota)", () => {
    const r = conferirTripleMatch({ quantidade: 10, valor: 5000 }, { quantidade: 10, valor: 5000 }, { quantidade: 10, valor: 4500 });
    expect(r.divergente).toBe(true);
    expect(r.divergenteQuantidade).toBe(false);
    expect(r.divergenteValor).toBe(true);
    expect(r.detalhe).toMatch(/Valor recebido \(R\$ 4500\.00\) difere da nota fiscal \(R\$ 5000\.00\)/);
  });

  it("detecta as duas divergências ao mesmo tempo", () => {
    const r = conferirTripleMatch({ quantidade: 10, valor: 5000 }, { quantidade: 10, valor: 5000 }, { quantidade: 7, valor: 4000 });
    expect(r.divergente).toBe(true);
    expect(r.divergenteQuantidade).toBe(true);
    expect(r.divergenteValor).toBe(true);
  });

  it("detecta nota excedendo a quantidade do pedido, mesmo com recebimento batendo com a nota", () => {
    const r = conferirTripleMatch({ quantidade: 5, valor: 5000 }, { quantidade: 8, valor: 5000 }, { quantidade: 8, valor: 5000 });
    expect(r.divergente).toBe(true);
    expect(r.divergenteQuantidade).toBe(true);
    expect(r.detalhe).toMatch(/Quantidade da nota fiscal \(8\) excede a quantidade do pedido \(5\)/);
  });
});
