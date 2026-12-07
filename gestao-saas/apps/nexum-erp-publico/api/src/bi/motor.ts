// api/src/bi/motor.ts — R24: catálogo de datasets expostos via API REST para BI de
// terceiros (ex.: Power BI). O catálogo é metadado fixo (nomes/campos das tabelas reais);
// os DADOS retornados por cada dataset são sempre lidos do banco em tempo real — nada
// hardcoded (cláusula 5.5).
import type { DatasetBi } from "@gestao/types";

export const CATALOGO_BI: DatasetBi[] = [
  {
    nome: "empregados",
    titulo: "Empregados",
    descricao: "Quadro de empregados ativos.",
    campos: ["id", "matricula", "nome"],
  },
  {
    nome: "contratos",
    titulo: "Contratos",
    descricao: "Contratos com fornecedores, valores e datas de vigência.",
    campos: ["id", "numero", "fornecedor", "objeto", "valorOriginal", "valorAtual", "dataInicio", "dataVencimento", "indiceReajuste"],
  },
  {
    nome: "empenhos",
    titulo: "Empenhos",
    descricao: "Empenhos orçamentários e saldo disponível.",
    campos: ["id", "numero", "valor", "saldo"],
  },
  {
    nome: "notas-fiscais",
    titulo: "Notas fiscais",
    descricao: "Notas fiscais recebidas, pendentes ou já liquidadas.",
    campos: ["id", "numero", "valor", "empenhoId"],
  },
  {
    nome: "patrimonio",
    titulo: "Patrimônio",
    descricao: "Bens patrimoniais incorporados via liquidação (R22).",
    campos: ["id", "descricao", "valorAquisicao", "notaFiscalId"],
  },
];

export function obterDataset(nome: string): DatasetBi | undefined {
  return CATALOGO_BI.find((d) => d.nome === nome);
}
