// folha.test.ts — R01/R05. Testa cálculo, parametrização de CCT (R01), tratamento de
// ponto com erros propositais (R05) e dado inválido. `npm test` (vitest) roda da raiz.
import { describe, it, expect } from "vitest";
import { apurarPonto } from "./parserPonto.js";
import {
  calcularCertidaoTempoServico,
  calcularHolerite,
  calcularImpactoBeneficio,
  calcularINSS,
  calcularIndicadoresProvisao,
  calcularIRRF,
  calcularProvisaoMensal,
  calcularValorFerias,
  regraBeneficioPadrao,
  salarioVigenteEm,
  traduzirErroFolha,
  validarSaldoProvisao,
} from "./motor.js";
import { regrasPadrao, comRegras } from "./regras.js";
import { ErroFolha, type Empregado, type HistoricoSalarial, type SaldoProvisaoEmpregado } from "./tipos.js";

const emp = (over: Partial<Empregado> = {}): Empregado => ({
  matricula: "0001",
  nome: "Fulano de Tal",
  salarioBase: 3000,
  regime: "CLT",
  dependentes: 0,
  ...over,
});

describe("parser de ponto (R05)", () => {
  it("apura horas de um dia normal (8h)", () => {
    const a = apurarPonto("2026-07-01 08:00 12:00 13:00 17:00", regrasPadrao());
    expect(a.horasTrabalhadas).toBe(8);
    expect(a.horasExtras50).toBe(0);
    expect(a.inconsistencias).toHaveLength(0);
  });

  it("calcula hora extra (10h no dia = 2h extra a 50%)", () => {
    const a = apurarPonto("2026-07-01 08:00 12:00 13:00 19:00", regrasPadrao());
    expect(a.horasTrabalhadas).toBe(10);
    expect(a.horasExtras50).toBe(2);
    expect(a.horasExtras100).toBe(0);
  });

  it("separa extra 50% e 100% (limite diário de 2h a 50%)", () => {
    // 12h trabalhadas = 4h extra: 2h a 50% + 2h a 100%
    const a = apurarPonto("2026-07-01 08:00 12:00 13:00 21:00", regrasPadrao());
    expect(a.horasTrabalhadas).toBe(12);
    expect(a.horasExtras50).toBe(2);
    expect(a.horasExtras100).toBe(2);
  });

  it("computa adicional noturno (horas após 22:00)", () => {
    const a = apurarPonto("2026-07-01 20:00 24:00", regrasPadrao());
    // 20:00–24:00 = 4h; noturno é 22:00–24:00 = 2h
    expect(a.horasNoturnas).toBe(2);
  });

  it("TRATA erros propositais sem quebrar (R05)", () => {
    const arquivo = [
      "2026-07-01 08:00 12:00 13:00 17:00", // ok
      "2026-07-02 08:00 12:00 13:00", // ímpar → descarta última
      "2026-07-03 17:00 09:00", // saída < entrada → descarta par
      "2026-07-04 08:00 25:61", // horário inválido
      "31/13/2026 08:00 12:00", // data inválida
      "2026-07-06", // dia sem marcação
    ].join("\n");
    const a = apurarPonto(arquivo, regrasPadrao());
    expect(a.inconsistencias.length).toBeGreaterThanOrEqual(5);
    // o dia 1 (válido) ainda foi apurado
    expect(a.horasTrabalhadas).toBeGreaterThan(0);
    // nenhuma exceção estourou
    expect(Array.isArray(a.inconsistencias)).toBe(true);
  });

  it("arquivo vazio vira inconsistência, não erro", () => {
    const a = apurarPonto("", regrasPadrao());
    expect(a.horasTrabalhadas).toBe(0);
    expect(a.inconsistencias.length).toBeGreaterThan(0);
  });
});

describe("tabelas legais", () => {
  it("INSS progressivo é maior em base maior", () => {
    const r = regrasPadrao();
    expect(calcularINSS(2000, r.inss)).toBeLessThan(calcularINSS(5000, r.inss));
  });
  it("INSS respeita o teto", () => {
    const r = regrasPadrao();
    const noTeto = calcularINSS(8157.41, r.inss);
    const acima = calcularINSS(50000, r.inss);
    expect(acima).toBe(noTeto); // acima do teto não aumenta
  });
  it("IRRF isento na 1a faixa", () => {
    expect(calcularIRRF(2000, regrasPadrao().irrf).valor).toBe(0);
  });
});

describe("motor de cálculo (R01/R05)", () => {
  it("gera holerite com líquido = proventos - descontos", () => {
    const ponto = apurarPonto("2026-07-01 08:00 12:00 13:00 17:00", regrasPadrao());
    const h = calcularHolerite(emp(), "2026-07", ponto, regrasPadrao());
    expect(h.liquido).toBeCloseTo(h.totalProventos - h.totalDescontos, 2);
    expect(h.totalProventos).toBeGreaterThanOrEqual(3000);
    // toda verba tem explicação (exigência da PoC)
    expect(h.verbas.every((v) => v.regra.length > 0)).toBe(true);
  });

  it("R01: mudar a regra de CCT muda o resultado (hora extra 50% → 80%)", () => {
    const ponto = apurarPonto("2026-07-01 08:00 12:00 13:00 19:00", regrasPadrao()); // 2h extra
    const base = calcularHolerite(emp(), "2026-07", ponto, regrasPadrao());
    const cct = calcularHolerite(emp(), "2026-07", ponto, comRegras({ percHoraExtra: 0.8 }));
    const extraBase = base.verbas.find((v) => v.codigo === "010")!.valor;
    const extraCct = cct.verbas.find((v) => v.codigo === "010")!.valor;
    expect(extraCct).toBeGreaterThan(extraBase);
  });

  it("R01: adicional de CCT parametrizado entra como provento explicado", () => {
    const ponto = apurarPonto("2026-07-01 08:00 12:00 13:00 17:00", regrasPadrao());
    const regras = comRegras({
      adicionais: [
        {
          codigo: "030",
          descricao: "Adicional de insalubridade",
          base: "SALARIO_BASE",
          percentual: 0.2,
          incideINSS: true,
          incideIRRF: true,
          origem: "CCT 2025 cláusula 12",
        },
      ],
    });
    const h = calcularHolerite(emp(), "2026-07", ponto, regras);
    const adic = h.verbas.find((v) => v.codigo === "030");
    expect(adic?.valor).toBeCloseTo(600, 2); // 20% de 3000
    expect(adic?.regra).toContain("cláusula 12");
  });

  it("estatutário não tem FGTS; CLT tem", () => {
    const ponto = apurarPonto("2026-07-01 08:00 12:00 13:00 17:00", regrasPadrao());
    const clt = calcularHolerite(emp({ regime: "CLT" }), "2026-07", ponto, regrasPadrao());
    const est = calcularHolerite(emp({ regime: "ESTATUTARIO" }), "2026-07", ponto, regrasPadrao());
    expect(clt.fgtsDepositado).toBeGreaterThan(0);
    expect(est.fgtsDepositado).toBe(0);
  });

  it("dependentes reduzem o IRRF", () => {
    const ponto = apurarPonto("2026-07-01 08:00 12:00 13:00 17:00", regrasPadrao());
    const semDep = calcularHolerite(emp({ salarioBase: 6000 }), "2026-07", ponto, regrasPadrao());
    const comDep = calcularHolerite(emp({ salarioBase: 6000, dependentes: 3 }), "2026-07", ponto, regrasPadrao());
    const irrfSem = semDep.verbas.find((v) => v.codigo === "610")!.valor;
    const irrfCom = comDep.verbas.find((v) => v.codigo === "610")!.valor;
    expect(irrfCom).toBeLessThan(irrfSem);
  });

  it("rejeita dado inválido com mensagem clara (salário zero)", () => {
    const ponto = apurarPonto("2026-07-01 08:00 12:00 13:00 17:00", regrasPadrao());
    expect(() => calcularHolerite(emp({ salarioBase: 0 }), "2026-07", ponto, regrasPadrao())).toThrow(ErroFolha);
  });

  it("rejeita competência inválida", () => {
    const ponto = apurarPonto("2026-07-01 08:00 12:00 13:00 17:00", regrasPadrao());
    expect(() => calcularHolerite(emp(), "julho/2026", ponto, regrasPadrao())).toThrow(/Compet/);
  });
});

describe("salarioVigenteEm (R08)", () => {
  const mudanca = (over: Partial<HistoricoSalarial> = {}): HistoricoSalarial => ({
    id: crypto.randomUUID(),
    empregadoId: "emp1",
    salarioAnterior: 3000,
    salarioNovo: 3500,
    competenciaVigencia: "2026-06",
    motivo: "reajuste",
    criadoEm: "2026-07-01T00:00:00Z",
    ...over,
  });

  it("sem histórico, o salário atual sempre valeu", () => {
    expect(salarioVigenteEm([], 3000, "2025-01")).toBe(3000);
  });

  it("competência antes de qualquer mudança usa o salário anterior à primeira mudança", () => {
    const r = salarioVigenteEm([mudanca()], 3500, "2026-01");
    expect(r).toBe(3000);
  });

  it("competência igual à vigência da mudança já usa o novo valor (limite inclusivo)", () => {
    const r = salarioVigenteEm([mudanca()], 3500, "2026-06");
    expect(r).toBe(3500);
  });

  it("competência depois da mudança usa o novo valor", () => {
    const r = salarioVigenteEm([mudanca()], 3500, "2026-12");
    expect(r).toBe(3500);
  });

  it("com duas mudanças, acha a correta pra uma competência intermediária", () => {
    const historico = [
      mudanca({ competenciaVigencia: "2026-06", salarioAnterior: 3000, salarioNovo: 3500 }),
      mudanca({ competenciaVigencia: "2026-09", salarioAnterior: 3500, salarioNovo: 4000 }),
    ];
    expect(salarioVigenteEm(historico, 4000, "2026-01")).toBe(3000);
    expect(salarioVigenteEm(historico, 4000, "2026-07")).toBe(3500);
    expect(salarioVigenteEm(historico, 4000, "2026-10")).toBe(4000);
  });
});

describe("traduzirErroFolha (R08)", () => {
  it("separa código e mensagem quando o erro segue o formato CODIGO: texto", () => {
    const r = traduzirErroFolha("SEM_ALTERACAO: novo salário é igual ao atual (R$ 3000.00).");
    expect(r.codigo).toBe("SEM_ALTERACAO");
    expect(r.mensagem).toBe("novo salário é igual ao atual (R$ 3000.00).");
  });

  it("usa código genérico quando a mensagem não segue o formato esperado", () => {
    const r = traduzirErroFolha("algo deu errado sem prefixo");
    expect(r.codigo).toBe("ERRO_FOLHA");
    expect(r.mensagem).toBe("algo deu errado sem prefixo");
  });
});

describe("calcularProvisaoMensal (R07)", () => {
  it("calcula 1/12 avos + 1/3 constitucional", () => {
    expect(calcularProvisaoMensal(3000)).toBe(333.33);
  });

  it("arredonda pra 2 casas decimais", () => {
    expect(calcularProvisaoMensal(3333)).toBe(370.33);
  });
});

describe("calcularValorFerias (R07)", () => {
  it("30 dias equivale à provisão de um ano inteiro (12 meses)", () => {
    const trintaDias = calcularValorFerias(3000, 30);
    const provisaoAnual = calcularProvisaoMensal(3000) * 12;
    expect(trintaDias).toBeCloseTo(provisaoAnual, 0);
  });

  it("15 dias é proporcionalmente metade de 30 dias", () => {
    expect(calcularValorFerias(3000, 15)).toBeCloseTo(calcularValorFerias(3000, 30) / 2, 1);
  });

  it("1 dia é o valor mínimo, maior que zero", () => {
    expect(calcularValorFerias(3000, 1)).toBeGreaterThan(0);
  });
});

describe("validarSaldoProvisao (R07)", () => {
  it("aprova quando o valor das férias cabe no saldo", () => {
    expect(validarSaldoProvisao(1000, 800).ok).toBe(true);
  });

  it("aprova no limite exato", () => {
    expect(validarSaldoProvisao(1000, 1000).ok).toBe(true);
  });

  it("recusa quando o valor excede o saldo, com mensagem clara", () => {
    const r = validarSaldoProvisao(500, 800);
    expect(r.ok).toBe(false);
    expect(r.motivo).toMatch(/^SALDO_PROVISAO_INSUFICIENTE:/);
  });
});

describe("calcularIndicadoresProvisao (R07)", () => {
  const saldo = (nome: string, valor: number): SaldoProvisaoEmpregado => ({
    empregado: { id: crypto.randomUUID(), matricula: "0001", nome },
    saldo: valor,
  });

  it("soma zero pra lista vazia", () => {
    const r = calcularIndicadoresProvisao([]);
    expect(r).toEqual({ totalProvisionado: 0, quantidadeEmpregados: 0 });
  });

  it("soma os saldos de vários empregados", () => {
    const r = calcularIndicadoresProvisao([saldo("A", 1000), saldo("B", 500.5)]);
    expect(r.totalProvisionado).toBe(1500.5);
    expect(r.quantidadeEmpregados).toBe(2);
  });
});

describe("calcularImpactoBeneficio (R11)", () => {
  it("paga o valor cheio quando não há ausências", () => {
    const r = calcularImpactoBeneficio(regraBeneficioPadrao(), []);
    expect(r.diasDescontados).toBe(0);
    expect(r.valorPago).toBe(600);
    expect(r.explicacao).toMatch(/integralmente/);
  });

  it("não desconta ausências de tipo que a regra não considera", () => {
    const r = calcularImpactoBeneficio(regraBeneficioPadrao(), [{ tipo: "ATESTADO", dias: 3 }]);
    expect(r.diasDescontados).toBe(0);
    expect(r.valorPago).toBe(600);
  });

  it("desconta proporcionalmente os dias de ausência computável", () => {
    const r = calcularImpactoBeneficio(regraBeneficioPadrao(), [{ tipo: "INJUSTIFICADA", dias: 2 }]);
    expect(r.diasDescontados).toBe(2);
    expect(r.valorPago).toBe(545.45); // 600 * (22-2)/22, arredondado
  });

  it("nunca paga valor negativo mesmo com ausências acima dos dias úteis", () => {
    const r = calcularImpactoBeneficio(regraBeneficioPadrao(), [{ tipo: "INJUSTIFICADA", dias: 30 }]);
    expect(r.diasDescontados).toBe(30);
    expect(r.valorPago).toBe(0);
  });

  it("a MESMA ausência produz valores diferentes conforme a regra (parametrização)", () => {
    const ausencias: Array<{ tipo: "INJUSTIFICADA" | "JUSTIFICADA" | "ATESTADO"; dias: number }> = [
      { tipo: "INJUSTIFICADA", dias: 2 },
      { tipo: "ATESTADO", dias: 1 },
    ];
    const regraPadrao = regraBeneficioPadrao();
    const regraAmpliada = { ...regraPadrao, tiposQueReduzem: ["INJUSTIFICADA", "ATESTADO"] as ("INJUSTIFICADA" | "ATESTADO")[] };

    const comRegraPadrao = calcularImpactoBeneficio(regraPadrao, ausencias);
    const comRegraAmpliada = calcularImpactoBeneficio(regraAmpliada, ausencias);

    expect(comRegraPadrao.diasDescontados).toBe(2);
    expect(comRegraAmpliada.diasDescontados).toBe(3);
    expect(comRegraAmpliada.valorPago).toBeLessThan(comRegraPadrao.valorPago);
  });
});

describe("calcularCertidaoTempoServico (R02)", () => {
  it("conta 1 dia quando admissão e referência são o mesmo dia", () => {
    const r = calcularCertidaoTempoServico("2020-01-01", "2020-01-01", []);
    expect(r.diasCorridos).toBe(1);
    expect(r.diasDescontados).toBe(0);
    expect(r.diasLiquidos).toBe(1);
    expect(r.tempoFormatado).toBe("1 dia");
  });

  it("conta os dias corridos inclusive entre admissão e referência", () => {
    const r = calcularCertidaoTempoServico("2020-01-01", "2020-01-10", []);
    expect(r.diasCorridos).toBe(10);
    expect(r.tempoFormatado).toBe("10 dias");
  });

  it("desconta dias de ausência INJUSTIFICADA do módulo de frequência (R11) — integração exigida pelo requisito", () => {
    const r = calcularCertidaoTempoServico("2020-01-01", "2020-01-10", [{ dias: 3 }]);
    expect(r.diasCorridos).toBe(10);
    expect(r.diasDescontados).toBe(3);
    expect(r.diasLiquidos).toBe(7);
    expect(r.tempoFormatado).toBe("7 dias");
  });

  it("soma múltiplas ausências injustificadas do período", () => {
    const r = calcularCertidaoTempoServico("2020-01-01", "2020-01-10", [{ dias: 2 }, { dias: 1 }]);
    expect(r.diasDescontados).toBe(3);
    expect(r.diasLiquidos).toBe(7);
  });

  it("nunca fica negativo mesmo com ausências acima dos dias corridos", () => {
    const r = calcularCertidaoTempoServico("2020-01-01", "2020-01-05", [{ dias: 100 }]);
    expect(r.diasLiquidos).toBe(0);
    expect(r.tempoFormatado).toBe("0 dias");
  });

  it("formata em anos/meses/dias na convenção 30/360 (1 ano e 1 dia)", () => {
    const admissao = "2000-01-01";
    const referencia = "2005-06-15";
    const diasCorridos = Math.floor((new Date(referencia + "T00:00:00").getTime() - new Date(admissao + "T00:00:00").getTime()) / 86_400_000) + 1;
    // 361 dias líquidos = 1 ano (360) + 1 dia. Descontamos o excedente via ausência arbitrária.
    const r = calcularCertidaoTempoServico(admissao, referencia, [{ dias: diasCorridos - 361 }]);
    expect(r.diasLiquidos).toBe(361);
    expect(r.tempoFormatado).toBe("1 ano e 1 dia");
  });

  it("formata em anos/meses/dias na convenção 30/360 (1 ano, 2 meses e 5 dias, plural)", () => {
    const admissao = "2000-01-01";
    const referencia = "2010-06-15";
    const diasCorridos = Math.floor((new Date(referencia + "T00:00:00").getTime() - new Date(admissao + "T00:00:00").getTime()) / 86_400_000) + 1;
    // 425 dias líquidos = 1 ano (360) + 2 meses (60) + 5 dias.
    const r = calcularCertidaoTempoServico(admissao, referencia, [{ dias: diasCorridos - 425 }]);
    expect(r.diasLiquidos).toBe(425);
    expect(r.tempoFormatado).toBe("1 ano, 2 meses e 5 dias");
  });
});
