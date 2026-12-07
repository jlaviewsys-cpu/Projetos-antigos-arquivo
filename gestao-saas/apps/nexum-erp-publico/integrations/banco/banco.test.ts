// Testes do R18 — parser OFX + categorizador.
// Fixtures simulam DOIS formatos reais diferentes (SGML 1.x estilo BB e XML 2.x),
// porque no dia da PoC o arquivo será desconhecido.
import { describe, it, expect } from "vitest";
import { parseOFX, parseDataOFX, parseValorOFX, ErroOFX } from "./parser.js";
import { categorizar } from "./categorizador.js";

const OFX_SGML = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
CHARSET:1252

<OFX>
<BANKMSGSRSV1><STMTTRNRS><STMTRS>
<BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20260701120000[-3:BRT]
<TRNAMT>-1234,56
<FITID>2026070100001
<MEMO>PAGTO DARF SIMPLES NACIONAL
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20260702
<TRNAMT>15000.00
<FITID>2026070200002
<MEMO>PIX RECEBIDO JOAO DA SILVA
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20260703
<TRNAMT>-89,90
<FITID>2026070300003
<MEMO>TARIFA CESTA DE SERVICOS
</STMTTRN>
</BANKTRANLIST>
</STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`;

const OFX_XML = `<?xml version="1.0" encoding="UTF-8"?>
<?OFX OFXHEADER="200" VERSION="220"?>
<OFX>
  <BANKMSGSRSV1><STMTTRNRS><STMTRS><BANKTRANLIST>
    <STMTTRN>
      <TRNTYPE>DEBIT</TRNTYPE>
      <DTPOSTED>20260705080000.000[-03:EST]</DTPOSTED>
      <TRNAMT>-2500.00</TRNAMT>
      <FITID>ABC-1</FITID>
      <MEMO>SABESP CONTA AGUA JUNHO</MEMO>
    </STMTTRN>
    <STMTTRN>
      <TRNTYPE>XFER</TRNTYPE>
      <DTPOSTED>20260706</DTPOSTED>
      <TRNAMT>1.234,56</TRNAMT>
      <FITID>ABC-2</FITID>
      <MEMO>TED RECEBIDA FORNECEDOR XYZ LTDA</MEMO>
    </STMTTRN>
    <STMTTRN>
      <TRNTYPE>OTHER</TRNTYPE>
      <DTPOSTED>20260707</DTPOSTED>
      <TRNAMT>-77.10</TRNAMT>
      <FITID>ABC-3</FITID>
      <MEMO>COMPRA QUALQUER SEM PADRAO</MEMO>
    </STMTTRN>
  </BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1>
</OFX>`;

describe("parseOFX", () => {
  it("lê OFX 1.x (SGML, tags sem fechamento, vírgula decimal, data com fuso)", () => {
    const l = parseOFX(OFX_SGML);
    expect(l).toHaveLength(3);
    expect(l[0]).toEqual({
      data: "2026-07-01",
      valor: -1234.56,
      descricao: "PAGTO DARF SIMPLES NACIONAL",
      documento: "2026070100001",
    });
    expect(l[1].valor).toBe(15000);
  });

  it("lê OFX 2.x (XML, tags fechadas, milhar com ponto e vírgula decimal)", () => {
    const l = parseOFX(OFX_XML);
    expect(l).toHaveLength(3);
    expect(l[0].data).toBe("2026-07-05");
    expect(l[1].valor).toBe(1234.56);
  });

  it("rejeita arquivo que não é OFX com mensagem clara", () => {
    expect(() => parseOFX("relatorio.pdf qualquer coisa")).toThrow(ErroOFX);
  });

  it("rejeita OFX sem lançamentos", () => {
    expect(() => parseOFX("<OFX><BANKTRANLIST></BANKTRANLIST></OFX>")).toThrow(/STMTTRN/);
  });

  it("valida datas e valores individualmente", () => {
    expect(parseDataOFX("20261231235959")).toBe("2026-12-31");
    expect(() => parseDataOFX("2026")).toThrow(ErroOFX);
    expect(() => parseDataOFX("20261332")).toThrow(ErroOFX);
    expect(parseValorOFX("-1.234,56")).toBe(-1234.56);
    expect(parseValorOFX("-150,00")).toBe(-150);
    expect(parseValorOFX("99.90")).toBe(99.9);
    expect(() => parseValorOFX("abc")).toThrow(ErroOFX);
  });
});

describe("categorizar", () => {
  it("aplica regra específica com explicação (imposto, tarifa, água)", () => {
    const s = categorizar(parseOFX(OFX_SGML));
    expect(s[0].categoriaSugerida).toBe("Impostos e encargos");
    expect(s[0].confianca).toBeGreaterThanOrEqual(0.9);
    expect(s[0].regra).toMatch(/darf/i);
    expect(s[2].categoriaSugerida).toBe("Tarifas bancárias");
  });

  it("usa natureza da operação quando não há regra específica (PIX crédito)", () => {
    const s = categorizar(parseOFX(OFX_SGML));
    expect(s[1].categoriaSugerida).toBe("Recebimentos via PIX");
    expect(s[1].regra).toMatch(/crédito/);
  });

  it("cai no fallback pelo sinal com confiança baixa e pedido de revisão", () => {
    const s = categorizar(parseOFX(OFX_XML));
    expect(s[2].categoriaSugerida).toBe("Pagamentos a classificar");
    expect(s[2].confianca).toBeLessThanOrEqual(0.3);
    expect(s[2].regra).toMatch(/revisar/);
  });

  it("toda sugestão tem justificativa não-vazia (explicabilidade p/ a Comissão)", () => {
    const todas = [...categorizar(parseOFX(OFX_SGML)), ...categorizar(parseOFX(OFX_XML))];
    for (const s of todas) expect(s.regra.length).toBeGreaterThan(10);
  });
});
