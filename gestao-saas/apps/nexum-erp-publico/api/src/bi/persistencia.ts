// api/src/bi/persistencia.ts — busca os dados reais de um dataset do catálogo (R24).
// Reaproveitado pela rota de exportação para BI e pelo painel com filtros (R38) — um único
// ponto de dispatch por nome de dataset.
import { listarContratos } from "../contratos/index.js";
import { listarEmpregados } from "../autoatendimento/index.js";
import { listarEmpenhos, listarNotasFiscais, listarPatrimonio } from "../r22/index.js";
import { obterDataset } from "./motor.js";

export async function buscarDadosDataset(nome: string): Promise<Record<string, unknown>[] | undefined> {
  const dataset = obterDataset(nome);
  if (!dataset) return undefined;

  switch (dataset.nome) {
    case "empregados":
      return ((await listarEmpregados()).dados ?? []) as unknown as Record<string, unknown>[];
    case "contratos":
      return ((await listarContratos()).dados ?? []) as unknown as Record<string, unknown>[];
    case "empenhos":
      return ((await listarEmpenhos()).dados ?? []) as unknown as Record<string, unknown>[];
    case "notas-fiscais":
      return ((await listarNotasFiscais()).dados ?? []) as unknown as Record<string, unknown>[];
    case "patrimonio":
      return ((await listarPatrimonio()).dados ?? []) as unknown as Record<string, unknown>[];
    default:
      return [];
  }
}
