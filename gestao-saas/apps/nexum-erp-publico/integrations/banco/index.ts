// integrations/banco — Conciliação bancária (R18).
export interface LancamentoOFX {
  data: string; // ISO
  valor: number;
  descricao: string;
  documento?: string;
}

export interface SugestaoCategoria {
  lancamento: LancamentoOFX;
  categoriaSugerida: string;
  confianca: number; // 0..1
  regra: string; // por que categorizou assim (explicabilidade p/ a Comissão)
}

export interface ConciliacaoAdapter {
  parseOFX(conteudo: string): LancamentoOFX[];
  categorizar(lancamentos: LancamentoOFX[]): SugestaoCategoria[];
}

import { parseOFX } from "./parser.js";
import { categorizar } from "./categorizador.js";

export { parseOFX, ErroOFX, parseDataOFX, parseValorOFX } from "./parser.js";
export { categorizar } from "./categorizador.js";

export const conciliacaoBancoAdapter: ConciliacaoAdapter = {
  parseOFX,
  categorizar,
};
