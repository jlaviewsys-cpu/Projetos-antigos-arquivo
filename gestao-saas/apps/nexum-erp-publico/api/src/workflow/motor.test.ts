import { describe, expect, it } from "vitest";
import { avaliarAvanco } from "./motor.js";

describe("avaliarAvanco (R50 — motor de workflow genérico)", () => {
  it("bloqueia decidir um fluxo que já não está EM_ANDAMENTO", () => {
    const r = avaliarAvanco("APROVADO", 0, 3, true);
    expect(r.permitido).toBe(false);
    expect(r.motivo).toMatch(/já está APROVADO/);
  });

  it("bloqueia rejeição sem justificativa", () => {
    const r = avaliarAvanco("EM_ANDAMENTO", 0, 3, false);
    expect(r.permitido).toBe(false);
    expect(r.motivo).toMatch(/justificativa/i);
  });

  it("rejeição com justificativa encerra o fluxo inteiro (REJEITADO), mesmo não sendo a última etapa", () => {
    const r = avaliarAvanco("EM_ANDAMENTO", 0, 3, false, "Documentação incompleta.");
    expect(r.permitido).toBe(true);
    expect(r.novoStatus).toBe("REJEITADO");
    expect(r.motivo).toContain("Documentação incompleta.");
  });

  it("aprovação numa etapa intermediária avança para a próxima, mantém EM_ANDAMENTO", () => {
    const r = avaliarAvanco("EM_ANDAMENTO", 0, 3, true);
    expect(r.permitido).toBe(true);
    expect(r.novoStatus).toBe("EM_ANDAMENTO");
    expect(r.novaEtapaAtual).toBe(1);
  });

  it("aprovação na última etapa conclui o fluxo (APROVADO)", () => {
    const r = avaliarAvanco("EM_ANDAMENTO", 2, 3, true);
    expect(r.permitido).toBe(true);
    expect(r.novoStatus).toBe("APROVADO");
    expect(r.novaEtapaAtual).toBe(2);
  });

  it("a MESMA etapa produz avanço ou encerramento conforme o número de etapas da definição (parametrização)", () => {
    const comMaisEtapas = avaliarAvanco("EM_ANDAMENTO", 0, 5, true);
    const comUmaEtapaSo = avaliarAvanco("EM_ANDAMENTO", 0, 1, true);
    expect(comMaisEtapas.novoStatus).toBe("EM_ANDAMENTO");
    expect(comUmaEtapaSo.novoStatus).toBe("APROVADO");
  });
});
