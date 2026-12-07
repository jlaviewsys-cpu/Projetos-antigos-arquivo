// integrations/esocial/homolog.ts — R03/R15: adapter que gera, assina e transporta
// o evento ao webservice de HOMOLOGAÇÃO do eSocial. A autenticação é por
// certificado cliente (TLS mútuo com o e-CNPJ A1) — não é login/senha, é o mesmo
// certificado usado para assinar o XML (ver assinatura.ts). Ver POC-PLANO.md §4/§8.
//
// Envelope SOAP e formato do Id do evento validados de ponta a ponta contra o
// servidor real de homologação em 19/07 (ver STATUS.md): TLS mútuo autenticado,
// schema aceito (HTTP 200). O WSDL oficial foi baixado direto do servidor
// (?singleWsdl, exige o próprio certificado) para confirmar a estrutura exata.
import https from "node:https";
import type { EventoESocial, ReciboESocial, ESocialAdapter } from "./index.js";
import { assinarXml, extrairCredencial, type CredencialESocial } from "./assinatura.js";
import { gerarXmlS1000, gerarXmlS2220, gerarXmlS2300, type ResultadoExame, type TipoExameOcupacional } from "./xml.js";
import { ErroESocial } from "./erros.js";

export interface ConfigESocialHomolog {
  // Necessário só para GERAR o XML (identificação do empregador no evento).
  cnpjEmpregador: string;
  // Necessário só para ENVIAR/CONSULTAR (certificado + endpoints). Se ausente,
  // gerarXml() continua funcionando — enviar()/consultarStatus() lançam
  // ErroESocial explicando o que falta (permite gerar+visualizar o XML mesmo
  // antes do certificado chegar, ver STATUS.md).
  pfx?: Buffer;
  senha?: string;
  urlEnvio?: string; // webservice de lote de eventos (homologação)
  urlConsulta?: string; // webservice de consulta de lote
}

function texto(payload: Record<string, unknown>, chave: string): string {
  const v = payload[chave];
  if (typeof v !== "string" || !v.trim()) throw new ErroESocial(`Campo obrigatório ausente: "${chave}".`);
  return v;
}

function numero(payload: Record<string, unknown>, chave: string): number {
  const v = Number(payload[chave]);
  if (!Number.isFinite(v)) throw new ErroESocial(`Campo obrigatório ausente ou não numérico: "${chave}".`);
  return v;
}

/**
 * Remove o prólogo `<?xml ...?>` de um XML antes de embutir como filho de outro
 * documento — uma declaração XML só pode aparecer no início de um documento,
 * nunca aninhada (o webservice do eSocial rejeita com XmlException se aparecer).
 */
function semDeclaracaoXml(xml: string): string {
  return xml.replace(/^\s*<\?xml[^>]*\?>\s*/, "");
}

// Valores confirmados baixando o WSDL real do servidor de homologação (com o
// certificado cliente — o endpoint ?singleWsdl também exige TLS mútuo).
const SOAP_ACTION_ENVIAR =
  "http://www.esocial.gov.br/servicos/empregador/lote/eventos/envio/v1_1_0/ServicoEnviarLoteEventos/EnviarLoteEventos";
const SOAP_ACTION_CONSULTAR =
  "http://www.esocial.gov.br/servicos/empregador/lote/eventos/envio/consulta/retornoProcessamento/v1_1_0/ServicoConsultarLoteEventos/ConsultarLoteEventos";
const NS_CONSULTAR = "http://www.esocial.gov.br/servicos/empregador/lote/eventos/envio/consulta/retornoProcessamento/v1_1_0";

/**
 * Faz o POST com TLS mútuo (certificado cliente) e devolve o corpo bruto da resposta.
 *
 * Usa `key`/`cert` em PEM (extraídos do .pfx via node-forge em assinatura.ts), NÃO
 * `pfx`/`passphrase` direto: o parser PKCS#12 nativo do Node (OpenSSL 3) rejeita
 * certificados ICP-Brasil com criptografia legada (comum em e-CNPJ) com o erro
 * "Unsupported PKCS12 PFX data" — confirmado testando com o certificado real desta
 * sessão. node-forge tem parser próprio (puro JS) que não tem essa limitação, e já
 * é usado pra assinatura — reaproveitado aqui pro transporte.
 */
function postComCertificado(
  credencial: CredencialESocial,
  url: string,
  soapAction: string,
  envelope: string
): Promise<{ statusCode?: number; corpo: string }> {
  return new Promise((resolve, reject) => {
    const alvo = new URL(url);
    const req = https.request(
      {
        hostname: alvo.hostname,
        port: alvo.port || 443,
        path: alvo.pathname + alvo.search,
        method: "POST",
        key: credencial.chavePrivadaPem,
        cert: credencial.certificadoPem,
        headers: {
          // SOAP 1.1 (não 1.2) — o webservice do eSocial rejeita application/soap+xml
          // com HTTP 415. Confirmado testando contra o servidor real de homologação.
          "Content-Type": "text/xml; charset=utf-8",
          SOAPAction: soapAction,
          "Content-Length": Buffer.byteLength(envelope),
        },
      },
      (res) => {
        let corpo = "";
        res.on("data", (chunk) => (corpo += chunk));
        res.on("end", () => resolve({ statusCode: res.statusCode, corpo }));
      }
    );
    req.on("error", (e) =>
      reject(new ErroESocial(`Falha na conexão TLS mútua com o webservice do eSocial (${alvo.hostname}): ${e.message}`))
    );
    req.write(envelope);
    req.end();
  });
}

/**
 * Interpreta o retorno do envio. O eSocial quase sempre responde HTTP 200
 * mesmo em rejeição de negócio (o resultado real vai no `cdResposta` dentro
 * do corpo) — checar só o status HTTP como "sucesso" é um bug (confirmado:
 * rejeições com cdResposta 401/402 chegam com HTTP 200). cdResposta "201" =
 * "Lote Recebido com Sucesso" (confirmado contra o servidor real, 19/07).
 */
function interpretarRetorno(corpo: string, statusCode: number | undefined, idEvento: string): ReciboESocial {
  const cdRespostaMatch = /<cdResposta>([^<]+)<\/cdResposta>/.exec(corpo);
  const descRespostaMatch = /<descResposta>([^<]+)<\/descResposta>/.exec(corpo);
  const protocoloMatch = /<protocoloEnvio>([^<]+)<\/protocoloEnvio>/.exec(corpo);
  const ocorrencias = [...corpo.matchAll(/<descricao>([^<]+)<\/descricao>/g)].map((m) => m[1]);

  const sucesso = cdRespostaMatch?.[1] === "201";

  const mensagem = sucesso
    ? `Evento ${idEvento} transmitido ao eSocial — ${descRespostaMatch?.[1] ?? "aceito"} (protocolo ${protocoloMatch?.[1] ?? "?"}).`
    : cdRespostaMatch
      ? `${descRespostaMatch?.[1] ?? "Rejeitado"}${ocorrencias.length ? ": " + ocorrencias.join("; ") : ""}`
      : `Webservice do eSocial retornou HTTP ${statusCode ?? "?"} sem cdResposta reconhecível: ${corpo.slice(0, 500)}`;

  return {
    protocolo: protocoloMatch?.[1] ?? idEvento,
    status: sucesso ? "enviado" : "rejeitado",
    recebidoEm: new Date().toISOString(),
    mensagem,
  };
}

export class ESocialHomologAdapter implements ESocialAdapter {
  private credencial?: CredencialESocial;

  constructor(private config: ConfigESocialHomolog) {}

  /**
   * Extrai chave+certificado do .pfx uma vez. Lança ErroESocial se o certificado
   * não estiver configurado (motivo mais comum até o e-CNPJ A1 estar disponível)
   * ou se a senha/arquivo forem inválidos.
   */
  private obterCredencial(): CredencialESocial {
    if (!this.config.pfx || !this.config.senha) {
      throw new ErroESocial(
        "Certificado e-CNPJ A1 não configurado (ESOCIAL_CERT_PFX_PATH/ESOCIAL_CERT_SENHA) — o XML foi gerado, mas não pode ser enviado ainda."
      );
    }
    if (!this.credencial) this.credencial = extrairCredencial(this.config.pfx, this.config.senha);
    return this.credencial;
  }

  private endpoints(): { urlEnvio: string; urlConsulta: string } {
    if (!this.config.urlEnvio || !this.config.urlConsulta) {
      throw new ErroESocial("URL do webservice do eSocial não configurada (ESOCIAL_URL_ENVIO/ESOCIAL_URL_CONSULTA).");
    }
    return { urlEnvio: this.config.urlEnvio, urlConsulta: this.config.urlConsulta };
  }

  async gerarXml(evento: EventoESocial): Promise<string> {
    const cnpjEmpregador = this.config.cnpjEmpregador;
    const p = evento.payload;

    if (evento.tipo === "S-1000") {
      const { xml } = gerarXmlS1000({
        cnpjEmpregador,
        classTrib: texto(p, "classTrib"),
        iniValid: texto(p, "iniValid"),
      });
      return xml;
    }

    if (evento.tipo === "S-2220") {
      const { xml } = gerarXmlS2220({
        cnpjEmpregador,
        cpfTrabalhador: texto(p, "cpfTrabalhador"),
        matricula: texto(p, "matricula"),
        dataExame: texto(p, "dataExame"),
        tipoExame: texto(p, "tipoExame") as TipoExameOcupacional,
        resultado: texto(p, "resultado") as ResultadoExame,
        medicoResponsavel: texto(p, "medicoResponsavel"),
        crm: texto(p, "crm"),
        ufCrm: texto(p, "ufCrm"),
      });
      return xml;
    }

    if (evento.tipo === "S-2300") {
      const { xml } = gerarXmlS2300({
        cnpjEmpregador,
        cpfEstagiario: texto(p, "cpfEstagiario"),
        nomeEstagiario: texto(p, "nomeEstagiario"),
        dataInicio: texto(p, "dataInicio"),
        instituicaoEnsino: texto(p, "instituicaoEnsino"),
        cnpjInstituicao: texto(p, "cnpjInstituicao"),
        areaAtuacao: texto(p, "areaAtuacao"),
        cargaHorariaSemanal: numero(p, "cargaHorariaSemanal"),
      });
      return xml;
    }

    throw new ErroESocial(`Tipo de evento não suportado por este adapter: ${evento.tipo} (só S-1000, S-2220 e S-2300).`);
  }

  /**
   * grupo do lote (Tabela de eventos do eSocial): 1 = eventos de tabela
   * (S-1000, ...), 2 = eventos não periódicos (S-2220, S-2300, ...). O
   * webservice rejeita com erro de schema se o grupo não bater com o tipo de
   * evento — inferido aqui a partir da tag raiz porque enviar() só recebe o
   * XML, não o EventoESocial original.
   */
  private inferirGrupo(xml: string): string {
    return xml.includes("<evtInfoEmpregador") ? "1" : "2";
  }

  async enviar(xml: string): Promise<ReciboESocial> {
    const credencial = this.obterCredencial();
    const { urlEnvio } = this.endpoints();
    const idMatch = /Id="([^"]+)"/.exec(xml);
    if (!idMatch) throw new ErroESocial("XML do evento sem atributo Id — não é possível assinar/enviar.");
    const idEvento = idMatch[1];
    const xmlAssinado = semDeclaracaoXml(assinarXml(xml, credencial, idEvento));

    // Lote com o(s) evento(s) — XML direto dentro de <loteEventos>, sem wrapper
    // de string. Confirmado no WSDL oficial baixado do servidor real (com o
    // certificado): loteEventos é <xs:any/>, não existe elemento "Msg" nesta
    // versão do serviço (v1_1_0) — outras fontes de referência estavam
    // desatualizadas nesse ponto.
    // ideTransmissor = quem está enviando o lote; nesta integração é sempre a
    // própria empresa (não um contador terceirizado), então usa o mesmo CNPJ
    // do empregador. Confirmado exigido pelo retorno real do servidor.
    const grupo = this.inferirGrupo(xml);
    const lote = `<eSocial xmlns="http://www.esocial.gov.br/schema/lote/eventos/envio/v1_1_1"><envioLoteEventos grupo="${grupo}"><ideEmpregador><tpInsc>1</tpInsc><nrInsc>${this.config.cnpjEmpregador}</nrInsc></ideEmpregador><ideTransmissor><tpInsc>1</tpInsc><nrInsc>${this.config.cnpjEmpregador}</nrInsc></ideTransmissor><eventos><evento Id="${idEvento}">${xmlAssinado}</evento></eventos></envioLoteEventos></eSocial>`;

    const envelope = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <EnviarLoteEventos xmlns="http://www.esocial.gov.br/servicos/empregador/lote/eventos/envio/v1_1_0">
      <loteEventos>${lote}</loteEventos>
    </EnviarLoteEventos>
  </soap:Body>
</soap:Envelope>`;

    const { statusCode, corpo } = await postComCertificado(credencial, urlEnvio, SOAP_ACTION_ENVIAR, envelope);
    return interpretarRetorno(corpo, statusCode, idEvento);
  }

  async consultarStatus(protocolo: string): Promise<ReciboESocial> {
    const credencial = this.obterCredencial();
    const { urlConsulta } = this.endpoints();

    // Mesmo padrão do envio: XML direto dentro de <consulta> (xs:any, sem
    // wrapper), confirmado no WSDL real baixado com o certificado.
    const consulta = `<eSocial xmlns="http://www.esocial.gov.br/schema/lote/eventos/consulta/retornoProcessamento/v1_1_0"><consultaLoteEventos><protocoloEnvio>${protocolo}</protocoloEnvio></consultaLoteEventos></eSocial>`;

    const envelope = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <ConsultarLoteEventos xmlns="${NS_CONSULTAR}">
      <consulta>${consulta}</consulta>
    </ConsultarLoteEventos>
  </soap:Body>
</soap:Envelope>`;

    const { statusCode, corpo } = await postComCertificado(credencial, urlConsulta, SOAP_ACTION_CONSULTAR, envelope);
    const processado = /<cdResposta>1<\/cdResposta>/.test(corpo);
    const sucesso = !!statusCode && statusCode < 300;

    return {
      protocolo,
      status: processado ? "processado" : sucesso ? "enviado" : "rejeitado",
      recebidoEm: new Date().toISOString(),
      mensagem: corpo.slice(0, 500),
    };
  }
}
