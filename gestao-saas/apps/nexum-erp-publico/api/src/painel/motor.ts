// api/src/painel/motor.ts — R38: painel em tempo real com filtros pedidos na hora. O motor só
// aplica filtros sobre dado real vindo do dataset (R24) — nunca um resultado pré-calculado
// (cláusula 5.5). "Tempo real" = o painel salvo guarda a DEFINIÇÃO do filtro, não os dados;
// toda vez que é reaberto, os dados são buscados de novo no dataset ao vivo.
import type { FiltroPainel, ResultadoValidacaoPainel } from "@gestao/types";

export function validarFiltro(filtro: FiltroPainel): ResultadoValidacaoPainel {
  if (!filtro.campo.trim()) return { valido: false, motivo: "Selecione o campo do filtro." };
  if (!filtro.valor.trim()) return { valido: false, motivo: `Informe um valor para filtrar "${filtro.campo}".` };
  if ((filtro.operador === "MAIOR_QUE" || filtro.operador === "MENOR_QUE") && Number.isNaN(Number(filtro.valor))) {
    return { valido: false, motivo: `Operador "${filtro.operador}" exige um valor numérico — recebido "${filtro.valor}".` };
  }
  return { valido: true, motivo: "Filtro válido." };
}

export function validarPainel(nome: string, dataset: string, filtros: FiltroPainel[]): ResultadoValidacaoPainel {
  if (!nome.trim()) return { valido: false, motivo: "Informe um nome para o painel." };
  if (!dataset.trim()) return { valido: false, motivo: "Selecione o dataset do painel." };
  for (const filtro of filtros) {
    const r = validarFiltro(filtro);
    if (!r.valido) return r;
  }
  return { valido: true, motivo: "Painel válido." };
}

function comparar(valorCampo: unknown, filtro: FiltroPainel): boolean {
  if (valorCampo === undefined || valorCampo === null) return false;
  switch (filtro.operador) {
    case "IGUAL":
      return String(valorCampo).toLowerCase() === filtro.valor.toLowerCase();
    case "CONTEM":
      return String(valorCampo).toLowerCase().includes(filtro.valor.toLowerCase());
    case "MAIOR_QUE":
      return Number(valorCampo) > Number(filtro.valor);
    case "MENOR_QUE":
      return Number(valorCampo) < Number(filtro.valor);
  }
}

/** Aplica os filtros (AND entre todos) sobre os dados reais do dataset — puro, sem I/O. */
export function aplicarFiltros<T extends Record<string, unknown>>(dados: T[], filtros: FiltroPainel[]): T[] {
  if (filtros.length === 0) return dados;
  return dados.filter((registro) => filtros.every((f) => comparar(registro[f.campo], f)));
}
