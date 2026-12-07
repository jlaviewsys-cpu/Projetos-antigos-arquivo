import { describe, expect, it } from "vitest";
import { validarJornada } from "./motor.js";

describe("validarJornada (R04)", () => {
  it("bloqueia sem dias da semana", () => {
    expect(validarJornada([], "08:00", "17:00", 40).valido).toBe(false);
  });

  it("bloqueia horário mal formado", () => {
    expect(validarJornada(["SEG"], "8h", "17:00", 40).valido).toBe(false);
  });

  it("bloqueia saída antes ou igual à entrada", () => {
    expect(validarJornada(["SEG"], "17:00", "08:00", 40).valido).toBe(false);
    expect(validarJornada(["SEG"], "08:00", "08:00", 40).valido).toBe(false);
  });

  it("bloqueia carga horária zero ou negativa", () => {
    expect(validarJornada(["SEG"], "08:00", "17:00", 0).valido).toBe(false);
  });

  it("aceita jornada comercial padrão", () => {
    expect(validarJornada(["SEG", "TER", "QUA", "QUI", "SEX"], "08:00", "17:00", 40).valido).toBe(true);
  });

  it("aceita jornada de plantão 12x36 (diferente da comercial, mesma validação)", () => {
    expect(validarJornada(["SEG", "QUA", "SEX"], "07:00", "19:00", 36).valido).toBe(true);
  });
});
