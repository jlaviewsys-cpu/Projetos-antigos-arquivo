import { describe, expect, it } from "vitest";
import { validarSolicitacaoAnonimizacao } from "./motor.js";

describe("validarSolicitacaoAnonimizacao (R30)", () => {
  it("bloqueia entidade não elegível", () => {
    expect(validarSolicitacaoAnonimizacao("contrato", "id-1", ["nome"]).valido).toBe(false);
  });

  it("bloqueia id vazio", () => {
    expect(validarSolicitacaoAnonimizacao("empregado", "", ["nome"]).valido).toBe(false);
  });

  it("bloqueia lista de campos vazia", () => {
    expect(validarSolicitacaoAnonimizacao("empregado", "id-1", []).valido).toBe(false);
  });

  it("bloqueia campo fora da allowlist da entidade", () => {
    expect(validarSolicitacaoAnonimizacao("dependente", "id-1", ["parentesco"]).valido).toBe(false);
  });

  it("aceita solicitação válida para empregado", () => {
    expect(validarSolicitacaoAnonimizacao("empregado", "id-1", ["nome", "matricula"]).valido).toBe(true);
  });

  it("aceita solicitação válida para beneficiario", () => {
    expect(validarSolicitacaoAnonimizacao("beneficiario", "id-1", ["cpf"]).valido).toBe(true);
  });

  it("entidades diferentes têm allowlists diferentes (não hardcoded para uma só)", () => {
    expect(validarSolicitacaoAnonimizacao("dependente", "id-1", ["cpf"]).valido).toBe(false);
    expect(validarSolicitacaoAnonimizacao("beneficiario", "id-1", ["cpf"]).valido).toBe(true);
  });
});
