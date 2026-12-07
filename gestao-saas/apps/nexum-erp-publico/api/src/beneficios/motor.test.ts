import { describe, expect, it } from "vitest";
import { avaliarStatusBeneficio, validarBeneficio } from "./motor.js";

describe("validarBeneficio (R47)", () => {
  it("AUXILIO_CRECHE exige valorMensal > 0", () => {
    expect(validarBeneficio("AUXILIO_CRECHE", null, {}).valido).toBe(false);
    expect(validarBeneficio("AUXILIO_CRECHE", 0, {}).valido).toBe(false);
    expect(validarBeneficio("AUXILIO_CRECHE", 300, {}).valido).toBe(true);
  });

  it("ASSISTENCIA_MEDICA exige valorMensal > 0", () => {
    expect(validarBeneficio("ASSISTENCIA_MEDICA", null, {}).valido).toBe(false);
    expect(validarBeneficio("ASSISTENCIA_MEDICA", 450, {}).valido).toBe(true);
  });

  it("ESTAGIO exige instituicaoEnsino nos detalhes", () => {
    expect(validarBeneficio("ESTAGIO", null, {}).valido).toBe(false);
    expect(validarBeneficio("ESTAGIO", null, { instituicaoEnsino: "" }).valido).toBe(false);
    expect(validarBeneficio("ESTAGIO", null, { instituicaoEnsino: "UFRJ" }).valido).toBe(true);
  });

  it("SST exige tipoExame nos detalhes", () => {
    expect(validarBeneficio("SST", null, {}).valido).toBe(false);
    expect(validarBeneficio("SST", null, { tipoExame: "periodico" }).valido).toBe(true);
  });
});

describe("avaliarStatusBeneficio (R47)", () => {
  it("AINDA_NAO_INICIADO quando a data de início é no futuro", () => {
    expect(avaliarStatusBeneficio("2026-08-01", null, "2026-07-27")).toBe("AINDA_NAO_INICIADO");
  });

  it("ATIVO quando já começou e não tem data fim (vigência indeterminada)", () => {
    expect(avaliarStatusBeneficio("2026-01-01", null, "2026-07-27")).toBe("ATIVO");
  });

  it("ATIVO quando está dentro do intervalo com data fim", () => {
    expect(avaliarStatusBeneficio("2026-01-01", "2026-12-31", "2026-07-27")).toBe("ATIVO");
  });

  it("ENCERRADO quando passou da data fim", () => {
    expect(avaliarStatusBeneficio("2026-01-01", "2026-06-30", "2026-07-27")).toBe("ENCERRADO");
  });

  it("a MESMA vigência muda de status conforme a data de referência (não hardcoded)", () => {
    const inicio = "2026-01-01";
    const fim = "2026-06-30";
    expect(avaliarStatusBeneficio(inicio, fim, "2026-03-01")).toBe("ATIVO");
    expect(avaliarStatusBeneficio(inicio, fim, "2026-08-01")).toBe("ENCERRADO");
  });
});
