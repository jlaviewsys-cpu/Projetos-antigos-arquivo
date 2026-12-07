import { describe, expect, it } from "vitest";
import { validarBeneficiario, validarCpf, validarSolicitacaoReembolso } from "./motor.js";

describe("validarCpf (R12)", () => {
  it("aceita CPF válido", () => {
    expect(validarCpf("529.982.247-25")).toBe(true);
  });

  it("bloqueia CPF com dígitos verificadores incorretos", () => {
    expect(validarCpf("529.982.247-26")).toBe(false);
  });

  it("bloqueia CPF com todos os dígitos iguais", () => {
    expect(validarCpf("111.111.111-11")).toBe(false);
  });

  it("bloqueia CPF com quantidade errada de dígitos", () => {
    expect(validarCpf("123")).toBe(false);
  });
});

describe("validarBeneficiario (R12)", () => {
  it("bloqueia nome vazio", () => {
    expect(validarBeneficiario("", "529.982.247-25", "TITULAR").valido).toBe(false);
  });

  it("bloqueia CPF inválido", () => {
    expect(validarBeneficiario("Ana", "000.000.000-00", "TITULAR").valido).toBe(false);
  });

  it("bloqueia tipo inválido", () => {
    expect(validarBeneficiario("Ana", "529.982.247-25", "OUTRO").valido).toBe(false);
  });

  it("aceita beneficiário válido", () => {
    expect(validarBeneficiario("Ana", "529.982.247-25", "TITULAR").valido).toBe(true);
  });
});

describe("validarSolicitacaoReembolso (R12)", () => {
  it("bloqueia descrição vazia", () => {
    expect(validarSolicitacaoReembolso("", 100, "nota.pdf", "base64conteudo").valido).toBe(false);
  });

  it("bloqueia valor zero ou negativo", () => {
    expect(validarSolicitacaoReembolso("Consulta médica", 0, "nota.pdf", "base64conteudo").valido).toBe(false);
    expect(validarSolicitacaoReembolso("Consulta médica", -50, "nota.pdf", "base64conteudo").valido).toBe(false);
  });

  it("bloqueia ausência de documento", () => {
    expect(validarSolicitacaoReembolso("Consulta médica", 100, "", "").valido).toBe(false);
  });

  it("aceita solicitação válida", () => {
    expect(validarSolicitacaoReembolso("Consulta médica", 150.5, "nota.pdf", "base64conteudo").valido).toBe(true);
  });
});
