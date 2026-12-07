import { describe, expect, it } from "vitest";
import { avaliarHabilitacaoFornecedor } from "./motor.js";

describe("avaliarHabilitacaoFornecedor (R52 — GRC / portal do fornecedor R21)", () => {
  it("PENDENTE quando não há nenhuma CND enviada", () => {
    const r = avaliarHabilitacaoFornecedor([{ tipo: "NF", dataValidade: null }], "2026-07-26");
    expect(r.status).toBe("PENDENTE");
  });

  it("HABILITADO quando há uma CND com validade futura", () => {
    const r = avaliarHabilitacaoFornecedor([{ tipo: "CND", dataValidade: "2026-12-31" }], "2026-07-26");
    expect(r.status).toBe("HABILITADO");
  });

  it("HABILITADO quando a validade da CND é exatamente hoje (limite inclusivo)", () => {
    const r = avaliarHabilitacaoFornecedor([{ tipo: "CND", dataValidade: "2026-07-26" }], "2026-07-26");
    expect(r.status).toBe("HABILITADO");
  });

  it("INABILITADO quando a única CND está vencida", () => {
    const r = avaliarHabilitacaoFornecedor([{ tipo: "CND", dataValidade: "2026-01-01" }], "2026-07-26");
    expect(r.status).toBe("INABILITADO");
  });

  it("HABILITADO se ao menos UMA das várias CNDs estiver válida", () => {
    const r = avaliarHabilitacaoFornecedor(
      [
        { tipo: "CND", dataValidade: "2026-01-01" }, // vencida
        { tipo: "CND", dataValidade: "2027-01-01" }, // válida
      ],
      "2026-07-26"
    );
    expect(r.status).toBe("HABILITADO");
  });

  it("NF enviada sozinha NÃO habilita — só CND conta para a regra", () => {
    const r = avaliarHabilitacaoFornecedor([{ tipo: "NF", dataValidade: null }, { tipo: "NF", dataValidade: null }], "2026-07-26");
    expect(r.status).toBe("PENDENTE");
  });

  it("a MESMA lista de documentos muda de status conforme a data de referência (parametrização, não hardcoded)", () => {
    const documentos: Array<{ tipo: "CND"; dataValidade: string }> = [{ tipo: "CND", dataValidade: "2026-06-01" }];
    const antes = avaliarHabilitacaoFornecedor(documentos, "2026-05-01");
    const depois = avaliarHabilitacaoFornecedor(documentos, "2026-07-01");
    expect(antes.status).toBe("HABILITADO");
    expect(depois.status).toBe("INABILITADO");
  });
});
