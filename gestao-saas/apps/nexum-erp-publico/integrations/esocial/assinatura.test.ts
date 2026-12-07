// assinatura.test.ts — R03/R15. Prova que o mecanismo de assinatura XMLDSig
// funciona, usando um certificado de TESTE autoassinado gerado em memória — NUNCA
// o certificado real (e-CNPJ A1 não entra em teste automatizado nem no repo, ver
// docs/CONTAS.md). Pipeline: gerar par de chaves → empacotar em .pfx → extrair
// (extrairCredencial) → assinar (assinarXml) → verificar (verificarAssinatura).
import { describe, it, expect, beforeAll } from "vitest";
import forge from "node-forge";
import { ErroESocial } from "./erros.js";
import { assinarXml, extrairCredencial, verificarAssinatura, type CredencialESocial } from "./assinatura.js";

const SENHA_TESTE = "teste123";
let pfxTeste: Buffer;

/** Gera um certificado autoassinado + empacota em PKCS#12 (.pfx), só para teste. */
function gerarPfxDeTeste(senha: string): Buffer {
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = "01";
  cert.validity.notBefore = new Date();
  cert.validity.notAfter = new Date();
  cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 1);
  const attrs = [{ name: "commonName", value: "TESTE GESTAOSAAS LTDA" }, { name: "countryName", value: "BR" }];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.sign(keys.privateKey, forge.md.sha256.create());

  const p12Asn1 = forge.pkcs12.toPkcs12Asn1(keys.privateKey, cert, senha, { algorithm: "3des" });
  return Buffer.from(forge.asn1.toDer(p12Asn1).getBytes(), "binary");
}

beforeAll(() => {
  pfxTeste = gerarPfxDeTeste(SENHA_TESTE);
});

describe("extrairCredencial", () => {
  it("extrai chave privada e certificado PEM de um .pfx válido", () => {
    const credencial = extrairCredencial(pfxTeste, SENHA_TESTE);
    expect(credencial.chavePrivadaPem).toContain("PRIVATE KEY");
    expect(credencial.certificadoPem).toContain("CERTIFICATE");
  });

  it("lança ErroESocial com senha errada (nunca o erro cru do node-forge)", () => {
    expect(() => extrairCredencial(pfxTeste, "senha-errada")).toThrow(ErroESocial);
  });

  it("lança ErroESocial se o arquivo não for um .pfx válido", () => {
    expect(() => extrairCredencial(Buffer.from("não é um certificado"), SENHA_TESTE)).toThrow(ErroESocial);
  });
});

describe("assinarXml + verificarAssinatura", () => {
  let credencial: CredencialESocial;
  beforeAll(() => {
    credencial = extrairCredencial(pfxTeste, SENHA_TESTE);
  });

  const xmlExemplo = `<?xml version="1.0" encoding="UTF-8"?>
<eSocial xmlns="http://www.esocial.gov.br/schema/evt/evtMonit/v_S_01_03_00">
  <evtMonit Id="ID2112345678000199202607181530000001">
    <ideEvento><tpAmb>2</tpAmb></ideEvento>
  </evtMonit>
</eSocial>`;

  it("assina o XML e a assinatura resultante é válida contra o mesmo certificado", () => {
    const assinado = assinarXml(xmlExemplo, credencial, "ID2112345678000199202607181530000001");
    expect(assinado).toContain("<Signature");
    expect(assinado).toContain("<SignatureValue>");
    expect(verificarAssinatura(assinado, credencial.certificadoPem)).toBe(true);
  });

  it("detecta XML adulterado depois de assinado (assinatura não bate mais)", () => {
    const assinado = assinarXml(xmlExemplo, credencial, "ID2112345678000199202607181530000001");
    const adulterado = assinado.replace("<tpAmb>2</tpAmb>", "<tpAmb>1</tpAmb>");
    expect(verificarAssinatura(adulterado, credencial.certificadoPem)).toBe(false);
  });

  it("verificarAssinatura devolve false para XML sem assinatura nenhuma", () => {
    expect(verificarAssinatura(xmlExemplo, credencial.certificadoPem)).toBe(false);
  });

  it("lança ErroESocial se o elemento com o Id informado não existir no XML", () => {
    expect(() => assinarXml(xmlExemplo, credencial, "ID-QUE-NAO-EXISTE")).toThrow(ErroESocial);
  });
});
