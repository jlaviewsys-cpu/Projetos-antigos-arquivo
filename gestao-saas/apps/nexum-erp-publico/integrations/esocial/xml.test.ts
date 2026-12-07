// xml.test.ts — R03/R15. Testa a geração dos XMLs dos eventos S-1000 (info do
// empregador — pré-requisito), S-2220 (exame ocupacional) e S-2300 (estagiário):
// campos obrigatórios, formato bem formado, e rejeição de dado incompleto com
// erro legível.
import { describe, it, expect } from "vitest";
import { ErroESocial, gerarXmlS1000, gerarXmlS2220, gerarXmlS2300 } from "./xml.js";
import type { DadosS1000, DadosS2220, DadosS2300 } from "./xml.js";

const dadosS1000 = (over: Partial<DadosS1000> = {}): DadosS1000 => ({
  cnpjEmpregador: "12345678000199",
  classTrib: "02",
  iniValid: "2026-07",
  ...over,
});

const dadosS2220 = (over: Partial<DadosS2220> = {}): DadosS2220 => ({
  cnpjEmpregador: "12345678000199",
  cpfTrabalhador: "12345678901",
  matricula: "0001",
  dataExame: "2026-07-18",
  tipoExame: "PERIODICO",
  resultado: "APTO",
  medicoResponsavel: "Dra. Fulana de Tal",
  crm: "123456",
  ufCrm: "SP",
  ...over,
});

const dadosS2300 = (over: Partial<DadosS2300> = {}): DadosS2300 => ({
  cnpjEmpregador: "12345678000199",
  cpfEstagiario: "98765432100",
  nomeEstagiario: "Beltrano da Silva",
  dataInicio: "2026-08-01",
  instituicaoEnsino: "Universidade Exemplo",
  cnpjInstituicao: "11222333000144",
  areaAtuacao: "Tecnologia da Informação",
  cargaHorariaSemanal: 20,
  ...over,
});

describe("gerarXmlS1000 (pré-requisito eSocial)", () => {
  it("gera XML bem formado com os campos obrigatórios e defaults corretos", () => {
    const { xml, id } = gerarXmlS1000(dadosS1000());
    expect(xml).toContain("<evtInfoEmpregador");
    expect(xml).toContain(`Id="${id}"`);
    expect(xml).toContain("<nrInsc>12345678000199</nrInsc>");
    expect(xml).toContain("<classTrib>02</classTrib>");
    expect(xml).toContain("<iniValid>2026-07</iniValid>");
    expect(xml).toContain("<indCoop>0</indCoop>");
    expect(xml).toContain("<indConstr>0</indConstr>");
    expect(xml).toContain("<indDesFolha>0</indDesFolha>");
    expect(xml).toContain("<indOptRegEletron>1</indOptRegEletron>");
  });

  it("respeita indicadores customizados quando informados", () => {
    const { xml } = gerarXmlS1000(dadosS1000({ indCoop: "1", indOptRegEletron: "0" }));
    expect(xml).toContain("<indCoop>1</indCoop>");
    expect(xml).toContain("<indOptRegEletron>0</indOptRegEletron>");
  });

  it("rejeita classTrib ausente", () => {
    expect(() => gerarXmlS1000(dadosS1000({ classTrib: "" }))).toThrow(ErroESocial);
  });

  it("rejeita iniValid fora do formato AAAA-MM", () => {
    expect(() => gerarXmlS1000(dadosS1000({ iniValid: "2026-07-01" }))).toThrow(ErroESocial);
  });

  it("rejeita CNPJ do empregador fora do padrão", () => {
    expect(() => gerarXmlS1000(dadosS1000({ cnpjEmpregador: "123" }))).toThrow(ErroESocial);
  });
});

describe("gerarXmlS2220 (R03)", () => {
  it("gera XML bem formado com os campos obrigatórios", () => {
    const { xml, id } = gerarXmlS2220(dadosS2220());
    expect(xml).toContain("<evtMonit");
    expect(xml).toContain(`Id="${id}"`);
    expect(xml).toContain("<cpfTrab>12345678901</cpfTrab>");
    expect(xml).toContain("<nrInsc>12345678000199</nrInsc>");
    expect(xml).toContain("<dtAso>2026-07-18</dtAso>");
    expect(xml).toContain("<resAso>1</resAso>"); // APTO
    expect(xml).toContain("<nmMed>Dra. Fulana de Tal</nmMed>");
  });

  it("traduz o resultado INAPTO para o código 2", () => {
    const { xml } = gerarXmlS2220(dadosS2220({ resultado: "INAPTO" }));
    expect(xml).toContain("<resAso>2</resAso>");
  });

  it("cada chamada gera um Id diferente (evita colisão de eventos)", () => {
    const a = gerarXmlS2220(dadosS2220());
    const b = gerarXmlS2220(dadosS2220());
    expect(a.id).not.toBe(b.id);
  });

  it("rejeita CPF fora do padrão", () => {
    expect(() => gerarXmlS2220(dadosS2220({ cpfTrabalhador: "123" }))).toThrow(ErroESocial);
  });

  it("rejeita CNPJ do empregador fora do padrão", () => {
    expect(() => gerarXmlS2220(dadosS2220({ cnpjEmpregador: "123" }))).toThrow(ErroESocial);
  });

  it("rejeita data do exame fora do formato AAAA-MM-DD", () => {
    expect(() => gerarXmlS2220(dadosS2220({ dataExame: "18/07/2026" }))).toThrow(ErroESocial);
  });

  it("rejeita médico responsável ausente", () => {
    expect(() => gerarXmlS2220(dadosS2220({ medicoResponsavel: "" }))).toThrow(ErroESocial);
  });
});

describe("gerarXmlS2300 (R15)", () => {
  it("gera XML bem formado com os campos obrigatórios", () => {
    const { xml, id } = gerarXmlS2300(dadosS2300());
    expect(xml).toContain("<evtTSVInicio");
    expect(xml).toContain(`Id="${id}"`);
    expect(xml).toContain("<cpfTrab>98765432100</cpfTrab>");
    expect(xml).toContain("<nmTrab>Beltrano da Silva</nmTrab>");
    expect(xml).toContain("<dtInicio>2026-08-01</dtInicio>");
    expect(xml).toContain("<nmInst>Universidade Exemplo</nmInst>");
    expect(xml).toContain("<cargaHorSem>20</cargaHorSem>");
  });

  it("rejeita carga horária semanal zero ou negativa", () => {
    expect(() => gerarXmlS2300(dadosS2300({ cargaHorariaSemanal: 0 }))).toThrow(ErroESocial);
    expect(() => gerarXmlS2300(dadosS2300({ cargaHorariaSemanal: -5 }))).toThrow(ErroESocial);
  });

  it("rejeita CNPJ da instituição de ensino fora do padrão", () => {
    expect(() => gerarXmlS2300(dadosS2300({ cnpjInstituicao: "abc" }))).toThrow(ErroESocial);
  });

  it("rejeita nome do estagiário ausente", () => {
    expect(() => gerarXmlS2300(dadosS2300({ nomeEstagiario: "" }))).toThrow(ErroESocial);
  });
});
