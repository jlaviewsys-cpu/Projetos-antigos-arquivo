// integrations/esocial/assinatura.ts — R03/R15: extração de chave/certificado do
// arquivo .pfx (e-CNPJ A1, ICP-Brasil) e assinatura digital XMLDSig do evento,
// exigida pelo webservice do eSocial antes do transporte. Duas bibliotecas:
//   - node-forge: parseia o PKCS#12 (.pfx) e extrai chave privada + certificado.
//   - xml-crypto: assina o elemento do evento no padrão XMLDSig (enveloped signature).
// Pipeline validado com certificado de teste autoassinado antes de escrever este
// arquivo (gerar → empacotar em .pfx → extrair → assinar → verificar = ok).
import forge from "node-forge";
import { SignedXml } from "xml-crypto";
import { DOMParser } from "@xmldom/xmldom";
import * as xpath from "xpath";
import { ErroESocial } from "./erros.js";

export interface CredencialESocial {
  chavePrivadaPem: string;
  certificadoPem: string;
}

/**
 * Extrai a chave privada e o certificado (PEM) de um arquivo .pfx (e-CNPJ A1).
 * Lança ErroESocial com mensagem explicável se a senha estiver errada ou o
 * arquivo não for um PKCS#12 válido — nunca deixa o erro cru do node-forge subir.
 */
export function extrairCredencial(pfx: Buffer, senha: string): CredencialESocial {
  let p12: forge.pkcs12.Pkcs12Pfx;
  try {
    const p12Asn1 = forge.asn1.fromDer(forge.util.createBuffer(pfx.toString("binary")));
    p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, senha);
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "erro desconhecido";
    throw new ErroESocial(
      `Não foi possível ler o certificado .pfx — confira o arquivo (ESOCIAL_CERT_PFX_PATH) e a senha (ESOCIAL_CERT_SENHA). Detalhe: ${mensagem}`
    );
  }

  const keyBag = p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag]?.[0];
  const certBag = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag]?.[0];
  if (!keyBag?.key || !certBag?.cert) {
    throw new ErroESocial("O certificado .pfx não contém chave privada e certificado válidos (esperado e-CNPJ A1, ICP-Brasil).");
  }

  return {
    chavePrivadaPem: forge.pki.privateKeyToPem(keyBag.key),
    certificadoPem: forge.pki.certificateToPem(certBag.cert),
  };
}

const ALGORITMO_ASSINATURA = "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256";
const ALGORITMO_CANONICALIZACAO = "http://www.w3.org/2001/10/xml-exc-c14n#";
const ALGORITMO_DIGEST = "http://www.w3.org/2001/04/xmlenc#sha256";

/**
 * Assina digitalmente o elemento cujo atributo `Id="{elementoId}"` está em `xml`,
 * no padrão XMLDSig (enveloped signature) exigido pelo eSocial. Devolve o XML com
 * a tag `<Signature>` anexada dentro do elemento assinado.
 */
export function assinarXml(xml: string, credencial: CredencialESocial, elementoId: string): string {
  const xpathElemento = `//*[@Id='${elementoId}']`;
  const sig = new SignedXml({
    privateKey: credencial.chavePrivadaPem,
    publicCert: credencial.certificadoPem,
    signatureAlgorithm: ALGORITMO_ASSINATURA,
    canonicalizationAlgorithm: ALGORITMO_CANONICALIZACAO,
  });
  sig.addReference({
    xpath: xpathElemento,
    transforms: ["http://www.w3.org/2000/09/xmldsig#enveloped-signature", ALGORITMO_CANONICALIZACAO],
    digestAlgorithm: ALGORITMO_DIGEST,
  });
  try {
    sig.computeSignature(xml, { location: { reference: xpathElemento, action: "append" } });
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "erro desconhecido";
    throw new ErroESocial(`Falha ao assinar o XML do evento: ${mensagem}`);
  }
  return sig.getSignedXml();
}

/**
 * Verifica se `xmlAssinado` tem uma assinatura XMLDSig válida do certificado
 * informado. Usado nos testes (com certificado de teste) e como checagem própria
 * antes de transportar o XML ao webservice.
 */
export function verificarAssinatura(xmlAssinado: string, certificadoPem: string): boolean {
  const doc = new DOMParser().parseFromString(xmlAssinado);
  const nos = xpath.select(
    "//*[local-name(.)='Signature' and namespace-uri(.)='http://www.w3.org/2000/09/xmldsig#']",
    doc
  ) as Node[];
  const signatureNode = nos[0];
  if (!signatureNode) return false;
  const verificador = new SignedXml({ publicCert: certificadoPem });
  verificador.loadSignature(signatureNode);
  try {
    return verificador.checkSignature(xmlAssinado);
  } catch {
    return false;
  }
}
