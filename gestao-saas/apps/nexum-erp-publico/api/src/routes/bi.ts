// GET /api/bi/* — R24: API REST de extração de dados para BI de terceiros (ex.: Power BI).
// Somente leitura — reaproveita as funções de listagem já existentes de cada módulo; os
// dados retornados são sempre os reais do banco, nunca hardcoded (cláusula 5.5).
import { Router, type Request, type Response } from "express";
import { buscarDadosDataset, CATALOGO_BI, obterDataset } from "../bi/index.js";

export const rotaBi = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

rotaBi.get("/datasets", (_req: Request, res: Response) => {
  return res.json({ ok: true, data: CATALOGO_BI });
});

rotaBi.get("/datasets/:nome", async (req: Request, res: Response) => {
  const dataset = obterDataset(req.params.nome);
  if (!dataset) {
    return respostaErro(res, 404, "DATASET_INEXISTENTE", `Dataset não encontrado: "${req.params.nome}". Consulte GET /api/bi/datasets.`);
  }
  const data = await buscarDadosDataset(dataset.nome);
  return res.json({ ok: true, dataset: dataset.nome, data: data ?? [] });
});
