// apps/api/src/r22/motor.ts — R22: regras puras da liquidação integrada.
// Sem I/O (nada de Supabase aqui) — só as regras que a função Postgres
// liquidar_nota_fiscal (0005_contabil_patrimonio.sql) também aplica.
// Serve para: (1) validar saldo ANTES de chamar o RPC, devolvendo erro
// legível rápido; (2) montar a prévia do lançamento na tela; (3) ser
// testável sem banco. O RPC é a fonte de verdade (é ele quem grava);
// isto aqui é defesa em profundidade + explicabilidade.
import type { IndicadoresR25, LiquidacaoResumo, PartidaContabil } from "@gestao/types";

export interface PernaConferencia {
  quantidade: number;
  valor: number;
}

export interface ResultadoConferenciaMotor {
  divergenteQuantidade: boolean;
  divergenteValor: boolean;
  divergente: boolean;
  detalhe: string;
}

export class ErroR22 extends Error {}

const CONTA_BENS = "1.2.3 Bens Móveis e Imóveis";
const CONTA_FORNECEDORES = "2.1.3 Fornecedores a Pagar";

export interface ResultadoValidacaoSaldo {
  ok: boolean;
  saldo: number; // saldo do empenho ANTES desta liquidação
  motivo?: string; // preenchido quando ok = false
}

/**
 * Confere se o empenho tem saldo para a nota fiscal, replicando a mesma
 * regra do RPC (mesma mensagem, pra usuário ver o motivo sem round-trip
 * ao banco quando o valor já é obviamente maior que o saldo).
 */
export function validarSaldo(valorEmpenhado: number, valorLiquidado: number, valorNota: number): ResultadoValidacaoSaldo {
  const saldo = valorEmpenhado - valorLiquidado;
  if (valorNota > saldo) {
    return {
      ok: false,
      saldo,
      motivo: `SALDO_INSUFICIENTE: nota fiscal de R$ ${valorNota.toFixed(2)} excede o saldo disponível do empenho (R$ ${saldo.toFixed(2)} de R$ ${valorEmpenhado.toFixed(2)} empenhado).`,
    };
  }
  return { ok: true, saldo };
}

/** Monta a prévia do lançamento em partida dobrada (D Bens Móveis / C Fornecedores). */
export function montarPartidas(valor: number): PartidaContabil[] {
  if (valor <= 0) throw new ErroR22("Valor da nota fiscal deve ser maior que zero.");
  return [
    { conta: CONTA_BENS, tipo: "D", valor },
    { conta: CONTA_FORNECEDORES, tipo: "C", valor },
  ];
}

/** Gera o número de tombamento patrimonial: TOMB-{ano}-{sequencial com 4 dígitos}. */
export function gerarTombamento(ano: number, sequencial: number): string {
  if (sequencial < 1) throw new ErroR22("Sequencial de tombamento deve ser >= 1.");
  return `TOMB-${ano}-${String(sequencial).padStart(4, "0")}`;
}

/**
 * Traduz a mensagem de erro do RPC (formato "CODIGO: texto legível") em
 * { codigo, mensagem } para a resposta ApiResponse. Se não reconhecer o
 * formato, devolve um código genérico com a mensagem crua.
 */
export function traduzirErroRpc(mensagemBruta: string): { codigo: string; mensagem: string } {
  const match = /^([A-Z_]+):\s*(.+)$/s.exec(mensagemBruta);
  if (match) return { codigo: match[1], mensagem: match[2] };
  return { codigo: "ERRO_LIQUIDACAO", mensagem: mensagemBruta };
}

/**
 * Calcula os indicadores macro do dashboard (R25) a partir da lista de
 * liquidações já resolvida (NF + empenho + lançamento + bem juntos). Puro —
 * sem I/O — pra não recalcular no cliente a cada clique (evidência do R25
 * exige navegação "sem perda de performance": o backend já entrega pronto).
 */
export function calcularIndicadores(liquidacoes: LiquidacaoResumo[]): IndicadoresR25 {
  return {
    totalLiquidado: liquidacoes.reduce((soma, l) => soma + l.valor, 0),
    quantidadeLiquidacoes: liquidacoes.length,
    totalPatrimonial: liquidacoes.reduce((soma, l) => soma + l.bem.valorAquisicao, 0),
    quantidadeBens: liquidacoes.length,
  };
}

/**
 * Triplo check (R20): confere pedido (empenho) × nota fiscal × recebimento.
 * Puro, sem I/O — a mensagem em `detalhe` explica exatamente qual checagem
 * falhou, com os números reais (nunca uma mensagem genérica).
 *
 * Regras:
 *  - divergenteQuantidade: a nota não bate com o que foi recebido, OU a
 *    nota fatura mais do que o pedido autorizou.
 *  - divergenteValor: a nota não bate com o valor efetivamente recebido.
 */
export function conferirTripleMatch(
  pedido: PernaConferencia,
  nota: PernaConferencia,
  recebimento: PernaConferencia,
): ResultadoConferenciaMotor {
  const divergenteQuantidade = nota.quantidade !== recebimento.quantidade || nota.quantidade > pedido.quantidade;
  const divergenteValor = nota.valor !== recebimento.valor;
  const divergente = divergenteQuantidade || divergenteValor;

  const motivos: string[] = [];
  if (nota.quantidade !== recebimento.quantidade) {
    motivos.push(`Quantidade recebida (${recebimento.quantidade}) difere da nota fiscal (${nota.quantidade}).`);
  }
  if (nota.quantidade > pedido.quantidade) {
    motivos.push(`Quantidade da nota fiscal (${nota.quantidade}) excede a quantidade do pedido (${pedido.quantidade}).`);
  }
  if (divergenteValor) {
    motivos.push(`Valor recebido (R$ ${recebimento.valor.toFixed(2)}) difere da nota fiscal (R$ ${nota.valor.toFixed(2)}).`);
  }

  return {
    divergenteQuantidade,
    divergenteValor,
    divergente,
    detalhe: motivos.length > 0 ? motivos.join(" ") : "Pedido, nota fiscal e recebimento conferem — sem divergência.",
  };
}
