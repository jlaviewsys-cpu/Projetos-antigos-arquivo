// integrations/banco/categorizador.ts — Motor de categorização (R18).
// Estratégia em 3 camadas, todas EXPLICÁVEIS (campo `regra` diz por que categorizou):
//   1. Regras por termo na descrição (maior confiança) — vocabulário bancário BR.
//   2. Heurística por natureza do lançamento (PIX/TED/tarifa + sinal do valor).
//   3. Fallback pelo sinal (recebimento/pagamento a classificar) — baixa confiança.
// A Comissão entrega OFX desconhecido: o objetivo não é acertar 100%, é categorizar
// automaticamente com justificativa visível e deixar o ajuste manual a 1 clique.

import type { LancamentoOFX, SugestaoCategoria } from "./index.js";

interface Regra {
  categoria: string;
  termos: RegExp;
  confianca: number;
  /** se definido, a regra só vale para este sinal do valor */
  sinal?: "credito" | "debito";
}

// Ordem importa: primeira regra que casar vence. Específicas antes das genéricas.
const REGRAS: Regra[] = [
  { categoria: "Impostos e encargos", termos: /\b(darf|gps|das\b|fgts|inss|irrf|iss\b|icms|ipva|iptu|simples nacional)\b/i, confianca: 0.95, sinal: "debito" },
  { categoria: "Tarifas bancárias", termos: /\b(tarifa|tar\.|cesta|manuten[cç][aã]o de conta|anuidade|iof)\b/i, confianca: 0.95, sinal: "debito" },
  { categoria: "Folha de pagamento", termos: /\b(sal[aá]rio|folha|pagto?\.? func|holerite|13o|ferias|f[eé]rias|rescis[aã]o)\b/i, confianca: 0.9, sinal: "debito" },
  { categoria: "Energia elétrica", termos: /\b(enel|cpfl|eletropaulo|energisa|cemig|copel|light\b|energia el)\b/i, confianca: 0.9 },
  { categoria: "Água e saneamento", termos: /\b(sabesp|sanepar|copasa|embasa|caesb|saneamento)\b/i, confianca: 0.9 },
  { categoria: "Telecom e internet", termos: /\b(vivo|claro|tim\b|oi\b|algar|telefonica|net serv|internet)\b/i, confianca: 0.85 },
  { categoria: "Aluguel e condomínio", termos: /\b(aluguel|loca[cç][aã]o|condom[ií]nio|imobili[aá]ria)\b/i, confianca: 0.85 },
  { categoria: "Rendimentos de aplicação", termos: /\b(rendimento|juros s\/|aplic\.? ?financ|resgate|cdb|poupan[cç]a)\b/i, confianca: 0.85, sinal: "credito" },
  { categoria: "Estornos e devoluções", termos: /\b(estorno|devolu[cç][aã]o|ressarcimento)\b/i, confianca: 0.85 },
];

const NATUREZA: Regra[] = [
  { categoria: "Recebimentos via PIX", termos: /\bpix\b/i, confianca: 0.6, sinal: "credito" },
  { categoria: "Pagamentos via PIX", termos: /\bpix\b/i, confianca: 0.6, sinal: "debito" },
  { categoria: "Transferências recebidas (TED/DOC)", termos: /\b(ted|doc\b|transf)/i, confianca: 0.55, sinal: "credito" },
  { categoria: "Transferências enviadas (TED/DOC)", termos: /\b(ted|doc\b|transf)/i, confianca: 0.55, sinal: "debito" },
  { categoria: "Pagamento de boleto/título", termos: /\b(boleto|t[ií]tulo|pagamento de conta)\b/i, confianca: 0.55, sinal: "debito" },
];

function sinalDe(l: LancamentoOFX): "credito" | "debito" {
  return l.valor >= 0 ? "credito" : "debito";
}

function aplicar(regras: Regra[], l: LancamentoOFX): { r: Regra; termo: string } | undefined {
  const sinal = sinalDe(l);
  for (const r of regras) {
    if (r.sinal && r.sinal !== sinal) continue;
    const m = l.descricao.match(r.termos);
    if (m) return { r, termo: m[0] };
  }
  return undefined;
}

/** Categoriza um lote de lançamentos, sempre com justificativa legível (explicabilidade p/ a Comissão). */
export function categorizar(lancamentos: LancamentoOFX[]): SugestaoCategoria[] {
  return lancamentos.map((lancamento) => {
    const especifica = aplicar(REGRAS, lancamento);
    if (especifica) {
      return {
        lancamento,
        categoriaSugerida: especifica.r.categoria,
        confianca: especifica.r.confianca,
        regra: `termo "${especifica.termo}" na descrição → ${especifica.r.categoria}`,
      };
    }
    const natureza = aplicar(NATUREZA, lancamento);
    if (natureza) {
      return {
        lancamento,
        categoriaSugerida: natureza.r.categoria,
        confianca: natureza.r.confianca,
        regra: `natureza da operação ("${natureza.termo}", ${sinalDe(lancamento) === "credito" ? "crédito" : "débito"}) → ${natureza.r.categoria}`,
      };
    }
    const credito = sinalDe(lancamento) === "credito";
    return {
      lancamento,
      categoriaSugerida: credito ? "Recebimentos a classificar" : "Pagamentos a classificar",
      confianca: 0.3,
      regra: `sem regra específica; classificado pelo sinal do valor (${credito ? "crédito" : "débito"}) — revisar manualmente`,
    };
  });
}
