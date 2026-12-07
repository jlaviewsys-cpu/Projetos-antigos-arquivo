// api/src/licitacao/motor.ts — R43: licitação e pregão eletrônico interno
// (sessão de lances + ata). Puro, sem I/O — testável isoladamente.
import type { AtaLicitacao, ItemLicitacao, Lance, Licitacao, ResultadoLance } from "@gestao/types";

const r2 = (n: number) => Math.round(n * 100) / 100;
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

/**
 * Avalia um lance contra o menor lance vigente do item (regra do pregão
 * eletrônico: só é aceito se for MENOR que o lance vigente — "lance
 * decrescente"). O primeiro lance de um item é sempre aceito.
 */
export function avaliarLance(menorLanceAtual: number | null, novoValor: number): ResultadoLance {
  if (menorLanceAtual === null) {
    return { aceito: true, motivo: `Primeiro lance do item — ${brl(novoValor)} aceito.`, menorLanceAtual: novoValor };
  }
  if (novoValor < menorLanceAtual) {
    return {
      aceito: true,
      motivo: `Lance de ${brl(novoValor)} aceito — menor que o lance vigente de ${brl(menorLanceAtual)}.`,
      menorLanceAtual: novoValor,
    };
  }
  return {
    aceito: false,
    motivo: `Lance de ${brl(novoValor)} REJEITADO — não é menor que o lance vigente de ${brl(menorLanceAtual)}.`,
    menorLanceAtual,
  };
}

/**
 * Monta a ata da licitação: cada item com seus lances (do menor para o
 * maior) e o vencedor (o menor lance recebido). Itens sem nenhum lance
 * contam pelo valor estimado (sem economia nesse item). Evidência
 * exigida pelo requisito.
 */
export function montarAta(licitacao: Licitacao, itens: ItemLicitacao[], lancesPorItem: Record<string, Lance[]>): AtaLicitacao {
  const itensComLances = itens.map((item) => {
    const lances = [...(lancesPorItem[item.id] ?? [])].sort((a, b) => a.valor - b.valor);
    const vencedor = lances.length > 0 ? { fornecedor: lances[0].fornecedor, valor: lances[0].valor } : undefined;
    return { item, lances, vencedor };
  });

  const valorTotalEstimado = r2(itens.reduce((s, i) => s + i.valorEstimado, 0));
  const valorTotalArrematado = r2(itensComLances.reduce((s, i) => s + (i.vencedor?.valor ?? i.item.valorEstimado), 0));
  const economiaGerada = r2(valorTotalEstimado - valorTotalArrematado);

  return {
    licitacao,
    itensComLances,
    valorTotalEstimado,
    valorTotalArrematado,
    economiaGerada,
    geradaEm: new Date().toISOString(),
  };
}
