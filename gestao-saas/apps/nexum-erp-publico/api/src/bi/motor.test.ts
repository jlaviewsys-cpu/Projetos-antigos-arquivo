import { describe, expect, it } from "vitest";
import { CATALOGO_BI, obterDataset } from "./motor.js";

describe("obterDataset (R24)", () => {
  it("encontra um dataset existente pelo nome", () => {
    expect(obterDataset("contratos")?.titulo).toBe("Contratos");
  });

  it("retorna undefined para dataset inexistente", () => {
    expect(obterDataset("inexistente")).toBeUndefined();
  });

  it("todo dataset do catálogo tem nome, título e ao menos 1 campo", () => {
    for (const d of CATALOGO_BI) {
      expect(d.nome.length).toBeGreaterThan(0);
      expect(d.titulo.length).toBeGreaterThan(0);
      expect(d.campos.length).toBeGreaterThan(0);
    }
  });
});
