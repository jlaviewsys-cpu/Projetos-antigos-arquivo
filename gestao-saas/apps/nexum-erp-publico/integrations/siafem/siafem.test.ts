// Testes do R27 — simulador SIAFEM com validação determinística.
import { describe, it, expect } from "vitest";
import { SiafemSimuladoAdapter, validarLiquidacao } from "./simulador.js";

const valida = { empenho: "2026NE000123", valor: 1500.5, favorecido: "FORNECEDOR XYZ LTDA", competencia: "2026-07" };
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("validarLiquidacao", () => {
  it("aceita liquidação válida", () => expect(validarLiquidacao(valida)).toEqual([]));
  it("explica cada erro (empenho, valor, favorecido, competência)", () => {
    const erros = validarLiquidacao({ empenho: "X1", valor: -10, favorecido: " ", competencia: "07/2026" });
    expect(erros).toHaveLength(4);
    expect(erros[0]).toMatch(/AAAANE999999/);
  });
});

describe("SiafemSimuladoAdapter", () => {
  it("envia e recebe retorno_ok com protocolo", async () => {
    const s = new SiafemSimuladoAdapter(30);
    const envio = await s.enviarLiquidacao(valida);
    expect(envio.status).toBe("enviado");
    await espera(60);
    const [m] = await s.monitorar();
    expect(m.status).toBe("retorno_ok");
    expect(m.retornoEm).toBeDefined();
    expect(m.mensagem).toMatch(/2026NE000123/);
  });

  it("dado inválido gera retorno_erro com motivo legível", async () => {
    const s = new SiafemSimuladoAdapter(30);
    await s.enviarLiquidacao({ ...valida, empenho: "EMPENHO-RUIM" });
    await espera(60);
    const [m] = await s.monitorar();
    expect(m.status).toBe("retorno_erro");
    expect(m.mensagem).toMatch(/fora do padrão/);
  });

  it("monitor lista envios do mais recente para o mais antigo", async () => {
    const s = new SiafemSimuladoAdapter(30);
    await s.enviarLiquidacao(valida);
    await espera(5);
    await s.enviarLiquidacao({ ...valida, empenho: "2026NE000999" });
    const lista = await s.monitorar();
    expect(lista).toHaveLength(2);
    expect(lista[0].enviadoEm >= lista[1].enviadoEm).toBe(true);
  });
});
