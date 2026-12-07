// integrations/esocial/xml.ts — R03/R15: geração do XML dos eventos S-2220
// (exame ocupacional) e S-2300 (estagiário). Estrutura simplificada mas bem
// formada, com os campos mínimos do leiaute do eSocial (S-1.3). Validação
// completa contra o XSD oficial fica como próximo passo — a evidência exigida
// pelo requisito é comprovação de ENVIO, não certificação de schema (ver
// ISSUES-POC.md R03/R15). Funções puras (sem I/O), testáveis sem rede/certificado.
import { ErroESocial } from "./erros.js";

function apenasDigitos(v: string | undefined): string {
  return (v ?? "").replace(/\D/g, "");
}

function validarCpf(cpf: string | undefined): string {
  const limpo = apenasDigitos(cpf);
  if (limpo.length !== 11) throw new ErroESocial(`CPF inválido: "${cpf}" (esperado 11 dígitos).`);
  return limpo;
}

function validarCnpj(cnpj: string | undefined): string {
  const limpo = apenasDigitos(cnpj);
  if (limpo.length !== 14) throw new ErroESocial(`CNPJ inválido: "${cnpj}" (esperado 14 dígitos).`);
  return limpo;
}

function validarDataISO(data: string | undefined, campo: string): string {
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data)) {
    throw new ErroESocial(`${campo} inválida: "${data}" (esperado AAAA-MM-DD).`);
  }
  return data;
}

/**
 * Monta o Id do evento no formato exigido pelo eSocial:
 *   "ID" + tpInsc(1) + nrInsc(14, CNPJ completo) + AAAAMMDDHHmmss(14) + sequencial(5, numérico)
 * tpInsc=1 (CNPJ). Total 36 caracteres.
 *
 * Confirmado contra o webservice real de homologação em 19/07 (ver STATUS.md):
 * o servidor rejeita com código 609 "Código inválido" em @Id se o formato não
 * bater. A primeira tentativa usou só a RAIZ do CNPJ (8 dígitos + zeros) — foi
 * rejeitada; usando o CNPJ COMPLETO (como nos campos <nrInsc> de
 * ideEmpregador/ideTransmissor) o servidor aceitou (cdResposta 201, "Lote
 * Recebido com Sucesso", protocolo real gerado). Fontes de terceiros
 * mencionando "só a raiz" descreviam um cenário diferente (provavelmente
 * específico de CPF/empregador doméstico) — não bater cegamente em
 * documentação de terceiros sem confirmar contra o servidor real.
 */
export function gerarIdEvento(cnpjEmpregador: string): string {
  const agora = new Date();
  const ts = agora.toISOString().replace(/[-:TZ.]/g, "").slice(0, 14); // AAAAMMDDHHmmss
  const seq = String(Math.floor(Math.random() * 100000)).padStart(5, "0");
  return `ID1${cnpjEmpregador}${ts}${seq}`;
}

export type TipoExameOcupacional = "ADMISSIONAL" | "PERIODICO" | "DEMISSIONAL" | "MUDANCA_FUNCAO" | "RETORNO_TRABALHO";
export type ResultadoExame = "APTO" | "INAPTO";

const CODIGO_TIPO_EXAME: Record<TipoExameOcupacional, string> = {
  ADMISSIONAL: "1",
  PERIODICO: "2",
  RETORNO_TRABALHO: "3",
  MUDANCA_FUNCAO: "4",
  DEMISSIONAL: "5",
};

export interface DadosS2220 {
  cnpjEmpregador: string;
  cpfTrabalhador: string;
  matricula: string;
  dataExame: string; // AAAA-MM-DD
  tipoExame: TipoExameOcupacional;
  resultado: ResultadoExame;
  medicoResponsavel: string;
  crm: string;
  ufCrm: string;
}

/** Gera o XML do evento S-2220 (exame médico ocupacional) — R03. */
export function gerarXmlS2220(dados: DadosS2220): { xml: string; id: string } {
  const cpf = validarCpf(dados.cpfTrabalhador);
  const cnpj = validarCnpj(dados.cnpjEmpregador);
  validarDataISO(dados.dataExame, "Data do exame");
  if (!dados.matricula?.trim()) throw new ErroESocial("Matrícula do trabalhador é obrigatória.");
  if (!dados.medicoResponsavel?.trim()) throw new ErroESocial("Nome do médico responsável é obrigatório.");
  if (!dados.crm?.trim()) throw new ErroESocial("CRM do médico é obrigatório.");
  if (!dados.ufCrm?.trim()) throw new ErroESocial("UF do CRM é obrigatória.");

  const id = gerarIdEvento(cnpj);
  const resultadoCodigo = dados.resultado === "APTO" ? "1" : "2";

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<eSocial xmlns="http://www.esocial.gov.br/schema/evt/evtMonit/v_S_01_03_00">
  <evtMonit Id="${id}">
    <ideEvento>
      <tpAmb>2</tpAmb>
      <procEmi>1</procEmi>
      <verProc>GestaoSaaS-1.0</verProc>
    </ideEvento>
    <ideEmpregador>
      <tpInsc>1</tpInsc>
      <nrInsc>${cnpj}</nrInsc>
    </ideEmpregador>
    <ideVinculo>
      <cpfTrab>${cpf}</cpfTrab>
      <matricula>${dados.matricula}</matricula>
    </ideVinculo>
    <exMedOcup>
      <aso>
        <dtAso>${dados.dataExame}</dtAso>
        <resAso>${resultadoCodigo}</resAso>
        <tpExameOcup>${CODIGO_TIPO_EXAME[dados.tipoExame]}</tpExameOcup>
        <medico>
          <nmMed>${dados.medicoResponsavel}</nmMed>
          <crm>${dados.crm}</crm>
          <ufCrm>${dados.ufCrm}</ufCrm>
        </medico>
      </aso>
    </exMedOcup>
  </evtMonit>
</eSocial>`;

  return { xml, id };
}

export interface DadosS2300 {
  cnpjEmpregador: string;
  cpfEstagiario: string;
  nomeEstagiario: string;
  dataInicio: string; // AAAA-MM-DD
  instituicaoEnsino: string;
  cnpjInstituicao: string;
  areaAtuacao: string;
  cargaHorariaSemanal: number;
}

/** Gera o XML do evento S-2300 (trabalhador sem vínculo — estagiário) — R15. */
export function gerarXmlS2300(dados: DadosS2300): { xml: string; id: string } {
  const cpf = validarCpf(dados.cpfEstagiario);
  const cnpjEmp = validarCnpj(dados.cnpjEmpregador);
  const cnpjInst = validarCnpj(dados.cnpjInstituicao);
  validarDataISO(dados.dataInicio, "Data de início do estágio");
  if (!dados.nomeEstagiario?.trim()) throw new ErroESocial("Nome do estagiário é obrigatório.");
  if (!dados.instituicaoEnsino?.trim()) throw new ErroESocial("Instituição de ensino é obrigatória.");
  if (!dados.areaAtuacao?.trim()) throw new ErroESocial("Área de atuação é obrigatória.");
  if (!(dados.cargaHorariaSemanal > 0)) throw new ErroESocial("Carga horária semanal deve ser positiva.");

  const id = gerarIdEvento(cnpjEmp);

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<eSocial xmlns="http://www.esocial.gov.br/schema/evt/evtTSVInicio/v_S_01_03_00">
  <evtTSVInicio Id="${id}">
    <ideEvento>
      <tpAmb>2</tpAmb>
      <procEmi>1</procEmi>
      <verProc>GestaoSaaS-1.0</verProc>
    </ideEvento>
    <ideEmpregador>
      <tpInsc>1</tpInsc>
      <nrInsc>${cnpjEmp}</nrInsc>
    </ideEmpregador>
    <trabalhador>
      <cpfTrab>${cpf}</cpfTrab>
      <nmTrab>${dados.nomeEstagiario}</nmTrab>
    </trabalhador>
    <infoTSVInicio>
      <tpTrabTemp>2</tpTrabTemp>
      <dtInicio>${dados.dataInicio}</dtInicio>
      <estagiario>
        <nmInst>${dados.instituicaoEnsino}</nmInst>
        <cnpjInst>${cnpjInst}</cnpjInst>
        <areaAtuacao>${dados.areaAtuacao}</areaAtuacao>
        <cargaHorSem>${dados.cargaHorariaSemanal}</cargaHorSem>
      </estagiario>
    </infoTSVInicio>
  </evtTSVInicio>
</eSocial>`;

  return { xml, id };
}

export interface DadosS1000 {
  cnpjEmpregador: string;
  classTrib: string; // Tabela 8 do eSocial — ex.: "02" (pessoa jurídica em geral)
  iniValid: string; // AAAA-MM — início da validade das informações
  indCoop?: "0" | "1"; // 0 = não é cooperativa (default)
  indConstr?: "0" | "1"; // 0 = não é construtora (default)
  indDesFolha?: "0" | "1"; // 0 = não optante pela desoneração da folha (default)
  indOptRegEletron?: "0" | "1"; // 1 = optante pelo registro eletrônico de empregados (default)
}

/**
 * Gera o XML do evento S-1000 (Informações do Empregador). Pré-requisito do
 * eSocial: precisa ser o PRIMEIRO evento aceito para um CNPJ em cada ambiente
 * (inclusive homologação/Produção Restrita, que é isolada por ambiente) — sem
 * ele, outros eventos (S-2220, S-2300, ...) são rejeitados. Descoberto testando
 * contra o servidor real (ver STATUS.md, 19/07).
 */
export function gerarXmlS1000(dados: DadosS1000): { xml: string; id: string } {
  const cnpj = validarCnpj(dados.cnpjEmpregador);
  if (!dados.classTrib?.trim()) throw new ErroESocial("Classificação tributária (classTrib) é obrigatória.");
  if (!/^\d{4}-\d{2}$/.test(dados.iniValid ?? "")) {
    throw new ErroESocial(`Início de validade inválido: "${dados.iniValid}" (esperado AAAA-MM).`);
  }

  const id = gerarIdEvento(cnpj);
  const indCoop = dados.indCoop ?? "0";
  const indConstr = dados.indConstr ?? "0";
  const indDesFolha = dados.indDesFolha ?? "0";
  const indOptRegEletron = dados.indOptRegEletron ?? "1";

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<eSocial xmlns="http://www.esocial.gov.br/schema/evt/evtInfoEmpregador/v_S_01_03_00">
  <evtInfoEmpregador Id="${id}">
    <ideEvento>
      <tpAmb>2</tpAmb>
      <procEmi>1</procEmi>
      <verProc>GestaoSaaS-1.0</verProc>
    </ideEvento>
    <ideEmpregador>
      <tpInsc>1</tpInsc>
      <nrInsc>${cnpj}</nrInsc>
    </ideEmpregador>
    <infoEmpregador>
      <inclusao>
        <idePeriodo>
          <iniValid>${dados.iniValid}</iniValid>
        </idePeriodo>
        <infoCadastro>
          <classTrib>${dados.classTrib}</classTrib>
          <indCoop>${indCoop}</indCoop>
          <indConstr>${indConstr}</indConstr>
          <indDesFolha>${indDesFolha}</indDesFolha>
          <indOptRegEletron>${indOptRegEletron}</indOptRegEletron>
        </infoCadastro>
      </inclusao>
    </infoEmpregador>
  </evtInfoEmpregador>
</eSocial>`;

  return { xml, id };
}
