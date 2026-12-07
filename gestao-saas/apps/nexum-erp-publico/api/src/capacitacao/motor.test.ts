import { describe, expect, it } from "vitest";
import { avaliarInscricaoCurso } from "./motor.js";

describe("avaliarInscricaoCurso (R09)", () => {
  it("bloqueia empregado já inscrito", () => {
    const r = avaliarInscricaoCurso(10, 3, true);
    expect(r.permitido).toBe(false);
    expect(r.motivo).toMatch(/já está inscrito/i);
  });

  it("bloqueia curso lotado", () => {
    const r = avaliarInscricaoCurso(5, 5, false);
    expect(r.permitido).toBe(false);
    expect(r.motivo).toMatch(/lotado/i);
  });

  it("permite inscrição com vaga disponível", () => {
    expect(avaliarInscricaoCurso(10, 3, false).permitido).toBe(true);
  });

  it("a MESMA quantidade de inscritos bloqueia ou nao conforme o numero de vagas do curso (parametrizacao)", () => {
    expect(avaliarInscricaoCurso(5, 4, false).permitido).toBe(true);
    expect(avaliarInscricaoCurso(4, 4, false).permitido).toBe(false);
  });
});
