// integrations/banco/parser.ts — Parser de OFX (R18).
// A Comissão entrega um OFX DESCONHECIDO na hora (cláusula 5.5). Por isso o parser
// precisa tolerar as duas famílias do formato e as variações comuns de bancos BR:
//   - OFX 1.x (SGML): tags sem fechamento  <TRNAMT>-150.00
//   - OFX 2.x (XML):  tags fechadas        <TRNAMT>-150.00</TRNAMT>
//   - Datas: AAAAMMDD | AAAAMMDDHHMMSS[.mmm][-3:BRT]
//   - Valores: "-150.00" | "-150,00" | "1.234,56"
// Sem dependência externa: menos superfície de erro no dia da PoC.

import type { LancamentoOFX } from "./index.js";

export class ErroOFX extends Error {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroOFX";
  }
}

/** Extrai o valor de uma tag "folha" (leaf) dentro de um bloco. Funciona para SGML e XML. */
function tag(bloco: string, nome: string): string | undefined {
  const m = bloco.match(new RegExp(`<${nome}>([^<\\r\\n]+)`, "i"));
  return m?.[1]?.trim() || undefined;
}

/** Converte data OFX para ISO (AAAA-MM-DD). Ignora hora/fuso — irrelevante p/ conciliação diária. */
export function parseDataOFX(bruta: string): string {
  const digitos = bruta.match(/^(\d{4})(\d{2})(\d{2})/);
  if (!digitos) throw new ErroOFX(`Data OFX inválida: "${bruta}"`);
  const [, ano, mes, dia] = digitos;
  const m = Number(mes), d = Number(dia);
  if (m < 1 || m > 12 || d < 1 || d > 31) throw new ErroOFX(`Data OFX fora de faixa: "${bruta}"`);
  return `${ano}-${mes}-${dia}`;
}

/** Converte valor OFX para número. Aceita ponto (padrão), vírgula (bancos BR) e milhar misto. */
export function parseValorOFX(bruto: string): number {
  let s = bruto.replace(/\s/g, "");
  const temVirgula = s.includes(",");
  const temPonto = s.includes(".");
  if (temVirgula && temPonto) s = s.replace(/\./g, "").replace(",", ".");   // 1.234,56
  else if (temVirgula) s = s.replace(",", ".");                              // -150,00
  const n = Number(s);
  if (!Number.isFinite(n)) throw new ErroOFX(`Valor OFX inválido: "${bruto}"`);
  return n;
}

/**
 * Parseia o conteúdo de um arquivo OFX e devolve os lançamentos (STMTTRN).
 * Lança ErroOFX com mensagem clara se o arquivo não for OFX ou não tiver lançamentos —
 * na PoC, mensagem de erro legível também é evidência de robustez.
 */
export function parseOFX(conteudo: string): LancamentoOFX[] {
  if (!conteudo || !/OFX/i.test(conteudo)) {
    throw new ErroOFX("Conteúdo não parece ser um arquivo OFX (marcador <OFX>/OFXHEADER ausente).");
  }
  const blocos = conteudo.match(/<STMTTRN>[\s\S]*?(?=<\/?STMTTRN>|$)/gi) ?? [];
  if (blocos.length === 0) {
    throw new ErroOFX("Arquivo OFX sem lançamentos (<STMTTRN> não encontrado).");
  }
  const lancamentos: LancamentoOFX[] = [];
  const erros: string[] = [];
  blocos.forEach((bloco, i) => {
    try {
      const data = tag(bloco, "DTPOSTED");
      const valor = tag(bloco, "TRNAMT");
      if (!data || !valor) throw new ErroOFX("DTPOSTED/TRNAMT ausente");
      lancamentos.push({
        data: parseDataOFX(data),
        valor: parseValorOFX(valor),
        // MEMO é o mais comum; NAME/PAYEE aparecem em alguns bancos.
        descricao: tag(bloco, "MEMO") ?? tag(bloco, "NAME") ?? tag(bloco, "PAYEE") ?? "(sem descrição)",
        documento: tag(bloco, "FITID") ?? tag(bloco, "CHECKNUM"),
      });
    } catch (e) {
      erros.push(`lançamento ${i + 1}: ${(e as Error).message}`);
    }
  });
  if (lancamentos.length === 0) {
    throw new ErroOFX(`Nenhum lançamento pôde ser lido. Problemas: ${erros.join("; ")}`);
  }
  return lancamentos;
}
