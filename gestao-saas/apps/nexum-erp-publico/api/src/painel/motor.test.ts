import { describe, expect, it } from "vitest";
import { aplicarFiltros, validarFiltro, validarPainel } from "./motor.js";

describe("validarFiltro (R38)", () => {
  it("bloqueia campo vazio", () => {
    expect(validarFiltro({ campo: "", operador: "IGUAL", valor: "x" }).valido).toBe(false);
  });

  it("bloqueia valor vazio", () => {
    expect(validarFiltro({ campo: "nome", operador: "IGUAL", valor: "" }).valido).toBe(false);
  });

  it("bloqueia MAIOR_QUE com valor não numérico", () => {
    expect(validarFiltro({ campo: "valor", operador: "MAIOR_QUE", valor: "abc" }).valido).toBe(false);
  });

  it("aceita filtro válido", () => {
    expect(validarFiltro({ campo: "nome", operador: "CONTEM", valor: "silva" }).valido).toBe(true);
  });
});

describe("validarPainel (R38)", () => {
  it("bloqueia nome vazio", () => {
    expect(validarPainel("", "contratos", []).valido).toBe(false);
  });

  it("bloqueia dataset vazio", () => {
    expect(validarPainel("Meu painel", "", []).valido).toBe(false);
  });

  it("aceita painel sem filtros (mostra o dataset inteiro)", () => {
    expect(validarPainel("Meu painel", "contratos", []).valido).toBe(true);
  });

  it("propaga erro de filtro inválido dentro da lista", () => {
    expect(validarPainel("Meu painel", "contratos", [{ campo: "valor", operador: "MAIOR_QUE", valor: "x" }]).valido).toBe(false);
  });
});

describe("aplicarFiltros (R38)", () => {
  const dados = [
    { nome: "Contrato A", valor: 1000 },
    { nome: "Contrato B", valor: 5000 },
    { nome: "Contrato C", valor: 15000 },
  ];

  it("sem filtros retorna tudo", () => {
    expect(aplicarFiltros(dados, [])).toHaveLength(3);
  });

  it("filtra por CONTEM em texto", () => {
    expect(aplicarFiltros(dados, [{ campo: "nome", operador: "CONTEM", valor: "b" }])).toEqual([{ nome: "Contrato B", valor: 5000 }]);
  });

  it("filtra por MAIOR_QUE em número", () => {
    expect(aplicarFiltros(dados, [{ campo: "valor", operador: "MAIOR_QUE", valor: "4000" }])).toHaveLength(2);
  });

  it("combina múltiplos filtros com AND", () => {
    const r = aplicarFiltros(dados, [
      { campo: "valor", operador: "MAIOR_QUE", valor: "2000" },
      { campo: "valor", operador: "MENOR_QUE", valor: "10000" },
    ]);
    expect(r).toEqual([{ nome: "Contrato B", valor: 5000 }]);
  });

  it("datasets diferentes produzem resultados filtrados diferentes (não hardcoded)", () => {
    const outrosDados = [{ nome: "X", valor: 999999 }];
    const filtro = [{ campo: "valor" as const, operador: "MAIOR_QUE" as const, valor: "500000" }];
    expect(aplicarFiltros(dados, filtro)).toHaveLength(0);
    expect(aplicarFiltros(outrosDados, filtro)).toHaveLength(1);
  });
});
