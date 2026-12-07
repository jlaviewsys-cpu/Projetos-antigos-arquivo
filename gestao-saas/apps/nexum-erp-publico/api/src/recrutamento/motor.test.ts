import { describe, expect, it } from "vitest";
import { avaliarTransicaoCandidatura } from "./motor.js";

describe("avaliarTransicaoCandidatura (R44)", () => {
  it("permite INSCRITO -> APROVADO_TRIAGEM", () => {
    expect(avaliarTransicaoCandidatura("INSCRITO", "APROVADO_TRIAGEM").permitido).toBe(true);
  });

  it("bloqueia REPROVADO_TRIAGEM sem motivo", () => {
    const r = avaliarTransicaoCandidatura("INSCRITO", "REPROVADO_TRIAGEM");
    expect(r.permitido).toBe(false);
    expect(r.motivo).toMatch(/motivo/i);
  });

  it("permite REPROVADO_TRIAGEM com motivo", () => {
    expect(avaliarTransicaoCandidatura("INSCRITO", "REPROVADO_TRIAGEM", "Perfil não atende ao requisito técnico.").permitido).toBe(true);
  });

  it("bloqueia pular etapa: INSCRITO -> SELECIONADO direto", () => {
    const r = avaliarTransicaoCandidatura("INSCRITO", "SELECIONADO");
    expect(r.permitido).toBe(false);
    expect(r.motivo).toMatch(/INSCRITO/);
  });

  it("bloqueia pular etapa: INSCRITO -> ADMITIDO direto", () => {
    expect(avaliarTransicaoCandidatura("INSCRITO", "ADMITIDO").permitido).toBe(false);
  });

  it("permite APROVADO_TRIAGEM -> SELECIONADO", () => {
    expect(avaliarTransicaoCandidatura("APROVADO_TRIAGEM", "SELECIONADO").permitido).toBe(true);
  });

  it("bloqueia NAO_SELECIONADO sem motivo, permite com motivo", () => {
    expect(avaliarTransicaoCandidatura("APROVADO_TRIAGEM", "NAO_SELECIONADO").permitido).toBe(false);
    expect(avaliarTransicaoCandidatura("APROVADO_TRIAGEM", "NAO_SELECIONADO", "Outro candidato com melhor aderência.").permitido).toBe(true);
  });

  it("permite SELECIONADO -> ADMITIDO", () => {
    expect(avaliarTransicaoCandidatura("SELECIONADO", "ADMITIDO").permitido).toBe(true);
  });

  it("bloqueia qualquer transição a partir de estados terminais", () => {
    expect(avaliarTransicaoCandidatura("ADMITIDO", "SELECIONADO").permitido).toBe(false);
    expect(avaliarTransicaoCandidatura("REPROVADO_TRIAGEM", "APROVADO_TRIAGEM").permitido).toBe(false);
    expect(avaliarTransicaoCandidatura("NAO_SELECIONADO", "ADMITIDO").permitido).toBe(false);
  });
});
