import https from "node:https";
import forge from "node-forge";
import { SignedXml } from "xml-crypto";
import { ObjectStorageService } from "./objectStorage";

/**
 * Integração real (mTLS/SOAP) com o webservice do eSocial.
 *
 * Endpoints oficiais (SOAP 1.2, exigem certificado digital A1/A3 ICP-Brasil
 * apresentado via mTLS na conexão TLS):
 * - Produção restrita (homologação): https://webservices.producaorestrita.esocial.gov.br
 * - Produção:                        https://webservices.envio.esocial.gov.br
 *
 * Sem um certificado genuíno emitido por uma AC credenciada ICP-Brasil e sem
 * a empresa homologada no eSocial, o handshake TLS é rejeitado pelo servidor
 * do governo — isso é esperado nesta infraestrutura e as falhas resultantes
 * são reportadas de forma legível ao usuário, em vez de escondidas.
 */

const ENDPOINTS = {
  restrita:
    "https://webservices.producaorestrita.esocial.gov.br/servicos/empregador/enviarloteeventos/WsEnviarLoteEventos.svc",
  producao:
    "https://webservices.envio.esocial.gov.br/servicos/empregador/enviarloteeventos/WsEnviarLoteEventos.svc",
} as const;

export type AmbienteEsocial = keyof typeof ENDPOINTS;

export class CertificadoA1Error extends Error {}

function parsePkcs12(pfxBuffer: Buffer, senha: string) {
  let p12Asn1: forge.asn1.Asn1;
  try {
    p12Asn1 = forge.asn1.fromDer(forge.util.createBuffer(pfxBuffer.toString("binary")));
  } catch {
    throw new CertificadoA1Error(
      "O arquivo enviado não é um certificado PKCS#12 (.pfx) válido.",
    );
  }

  try {
    return forge.pkcs12.pkcs12FromAsn1(p12Asn1, senha);
  } catch {
    throw new CertificadoA1Error(
      "Não foi possível abrir o certificado com a senha informada (senha incorreta ou arquivo corrompido).",
    );
  }
}

export interface CertificadoValidado {
  titular: string;
  validadeIso: string; // yyyy-mm-dd
}

/** Baixa o .pfx do object storage, valida a senha e extrai titular/validade do X.509. */
export async function baixarEValidarCertificado(
  objectPath: string,
  senha: string,
): Promise<{ pfxBuffer: Buffer; certificado: CertificadoValidado }> {
  const objectStorageService = new ObjectStorageService();
  const objectFile = await objectStorageService.getObjectEntityFile(objectPath);
  const [contents] = await objectFile.download();
  const pfxBuffer = Buffer.from(contents);

  const p12 = parsePkcs12(pfxBuffer, senha);
  const certBags =
    p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] ?? [];
  const cert = certBags[0]?.cert;
  if (!cert) {
    throw new CertificadoA1Error(
      "Nenhum certificado X.509 foi encontrado dentro do arquivo .pfx.",
    );
  }

  const cnField = cert.subject.getField("CN");
  const titular = cnField?.value ?? "Certificado A1";
  const validadeIso = cert.validity.notAfter.toISOString().slice(0, 10);

  return { pfxBuffer, certificado: { titular, validadeIso } };
}

function extrairPem(pfxBuffer: Buffer, senha: string): { certPem: string; keyPem: string } {
  const p12 = parsePkcs12(pfxBuffer, senha);
  const certBags =
    p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] ?? [];
  const keyBags =
    p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[
      forge.pki.oids.pkcs8ShroudedKeyBag
    ] ?? [];

  const cert = certBags[0]?.cert;
  const key = keyBags[0]?.key;
  if (!cert || !key) {
    throw new CertificadoA1Error(
      "Não foi possível extrair a chave privada e o certificado do arquivo .pfx.",
    );
  }

  return {
    certPem: forge.pki.certificateToPem(cert),
    keyPem: forge.pki.privateKeyToPem(key),
  };
}

/** Assina digitalmente o XML do evento (XMLDSig, enveloped, RSA-SHA256), padrão exigido pelo eSocial. */
export function assinarXmlEvento(
  xml: string,
  pfxBuffer: Buffer,
  senha: string,
): string {
  const { certPem, keyPem } = extrairPem(pfxBuffer, senha);

  const sig = new SignedXml({
    privateKey: keyPem,
    publicCert: certPem,
    signatureAlgorithm: "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256",
    canonicalizationAlgorithm: "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
  });

  sig.addReference({
    xpath: "//*[local-name(.)='eSocial']",
    digestAlgorithm: "http://www.w3.org/2001/04/xmlenc#sha256",
    transforms: [
      "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
      "http://www.w3.org/TR/2001/REC-xml-c14n-20010315",
    ],
  });

  sig.computeSignature(xml);
  return sig.getSignedXml();
}

export interface ResultadoTransmissao {
  sucesso: boolean;
  protocolo?: string;
  mensagem: string;
  respostaBruta?: string;
}

function montarEnvelopeSoap(xmlAssinadoDoLote: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>\n<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope">\n  <soap:Header/>\n  <soap:Body>\n    <EnviarLoteEventos xmlns="http://www.esocial.gov.br/servicos/empregador/lote/eventos/envio/v1_1_1">\n      <loteEventos>${xmlAssinadoDoLote}</loteEventos>\n    </EnviarLoteEventos>\n  </soap:Body>\n</soap:Envelope>`;
}

function extrairProtocolo(respostaXml: string): string | undefined {
  const match = respostaXml.match(/<(?:\w+:)?protocoloEnvio[^>]*>([^<]+)</i);
  return match?.[1];
}

function descreverErroDeRede(err: NodeJS.ErrnoException): string {
  switch (err.code) {
    case "UNABLE_TO_VERIFY_LEAF_SIGNATURE":
    case "CERT_UNTRUSTED":
    case "SELF_SIGNED_CERT_IN_CHAIN":
      return "O servidor do eSocial rejeitou o certificado A1 apresentado (não é reconhecido como emitido por uma Autoridade Certificadora credenciada ICP-Brasil, ou a empresa não está homologada no eSocial).";
    case "CERT_HAS_EXPIRED":
      return "O certificado A1 cadastrado está vencido.";
    case "ENOTFOUND":
    case "ECONNREFUSED":
    case "ECONNRESET":
      return `Não foi possível conectar ao webservice do eSocial (${err.code}). Verifique conectividade de rede com os servidores do governo.`;
    case "ETIMEDOUT":
      return "Tempo limite excedido ao conectar ao webservice do eSocial.";
    default:
      return `Falha de conexão/TLS com o webservice do eSocial: ${err.message}`;
  }
}

/** Envia o lote (assinado) ao webservice oficial do eSocial via SOAP sobre mTLS. */
export async function transmitirLoteEsocial({
  xmlAssinado,
  ambiente,
  pfxBuffer,
  senha,
}: {
  xmlAssinado: string;
  ambiente: AmbienteEsocial;
  pfxBuffer: Buffer;
  senha: string;
}): Promise<ResultadoTransmissao> {
  const endpoint = ENDPOINTS[ambiente] ?? ENDPOINTS.restrita;
  const soapEnvelope = montarEnvelopeSoap(xmlAssinado);
  const url = new URL(endpoint);

  return new Promise((resolve) => {
    const req = https.request(
      {
        hostname: url.hostname,
        port: 443,
        path: url.pathname,
        method: "POST",
        pfx: pfxBuffer,
        passphrase: senha,
        // Verificação padrão da cadeia TLS do servidor do eSocial (não desabilitamos
        // rejectUnauthorized — a validação do servidor governamental é mantida real).
        headers: {
          "Content-Type": "application/soap+xml; charset=utf-8",
          "Content-Length": Buffer.byteLength(soapEnvelope),
        },
        timeout: 20_000,
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          const ok =
            typeof res.statusCode === "number" &&
            res.statusCode >= 200 &&
            res.statusCode < 300;
          resolve({
            sucesso: ok,
            protocolo: ok ? extrairProtocolo(data) : undefined,
            mensagem: ok
              ? "Lote transmitido ao eSocial com sucesso."
              : `O webservice do eSocial retornou HTTP ${res.statusCode}.`,
            respostaBruta: data.slice(0, 4000),
          });
        });
      },
    );

    req.on("timeout", () => {
      req.destroy();
      resolve({
        sucesso: false,
        mensagem:
          "Tempo limite excedido ao conectar ao webservice do eSocial.",
      });
    });

    req.on("error", (err: NodeJS.ErrnoException) => {
      resolve({ sucesso: false, mensagem: descreverErroDeRede(err) });
    });

    req.write(soapEnvelope);
    req.end();
  });
}
