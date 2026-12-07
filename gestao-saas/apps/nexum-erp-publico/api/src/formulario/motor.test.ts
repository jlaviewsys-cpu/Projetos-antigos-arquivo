import { describe, expect, it } from "vitest";
import type { CampoFormulario } from "@gestao/types";
import { validarFormulario, validarResposta } from "./motor.js";

const campoTexto: CampoFormulario = { id: "c1", rotulo: "Nome", tipo: "TEXTO", obrigatorio: true };
const campoNumero: CampoFormulario = { id: "c2", rotulo: "Idade", tipo: "NUMERO", obrigatorio: false };
const campoData: CampoFormulario = { id: "c3", rotulo: "Data de nascimento", tipo: "DATA", obrigatorio: false };
const campoSelecao: CampoFormulario = { id: "c4", rotulo: "Turno", tipo: "SELECAO", obrigatorio: true, opcoes: ["Manhã", "Tarde"] };

describe("validarFormulario (R39)", () => {
  it("bloqueia título vazio", () => {
    expect(validarFormulario("", [campoTexto]).valido).toBe(false);
  });

  it("bloqueia formulário sem campos", () => {
    expect(validarFormulario("Pesquisa", []).valido).toBe(false);
  });

  it("bloqueia campo sem rótulo", () => {
    expect(validarFormulario("Pesquisa", [{ ...campoTexto, rotulo: "" }]).valido).toBe(false);
  });

  it("bloqueia SELECAO com menos de 2 opções", () => {
    expect(validarFormulario("Pesquisa", [{ ...campoSelecao, opcoes: ["Manhã"] }]).valido).toBe(false);
  });

  it("aceita formulário válido com múltiplos tipos de campo", () => {
    expect(validarFormulario("Pesquisa de satisfação", [campoTexto, campoNumero, campoData, campoSelecao]).valido).toBe(true);
  });
});

describe("validarResposta (R39)", () => {
  const campos = [campoTexto, campoNumero, campoData, campoSelecao];

  it("bloqueia campo obrigatório não respondido", () => {
    expect(validarResposta(campos, { c4: "Manhã" }).valido).toBe(false);
  });

  it("bloqueia NUMERO não numérico", () => {
    expect(validarResposta(campos, { c1: "Ana", c2: "abc", c4: "Manhã" }).valido).toBe(false);
  });

  it("bloqueia DATA inválida", () => {
    expect(validarResposta(campos, { c1: "Ana", c3: "não-é-data", c4: "Manhã" }).valido).toBe(false);
  });

  it("bloqueia SELECAO fora das opções", () => {
    expect(validarResposta(campos, { c1: "Ana", c4: "Noite" }).valido).toBe(false);
  });

  it("aceita campo opcional em branco", () => {
    expect(validarResposta(campos, { c1: "Ana", c4: "Manhã" }).valido).toBe(true);
  });

  it("aceita resposta completa e válida", () => {
    expect(validarResposta(campos, { c1: "Ana", c2: "30", c3: "2000-01-01", c4: "Tarde" }).valido).toBe(true);
  });
});
