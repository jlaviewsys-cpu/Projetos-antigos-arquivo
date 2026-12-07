// POST/GET /api/paineis/* — R38: painel em tempo real com filtros salvos.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { FiltroPainel, PainelSalvo } from "@gestao/types";
import { buscarDadosDataset, obterDataset } from "../bi/index.js";
import { aplicarFiltros, listarPaineis, salvarPainel } from "../painel/index.js";

export const rotaPainel = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const filtroSchema = z.object({
  campo: z.string().min(1),
  operador: z.enum(["IGUAL", "CONTEM", "MAIOR_QUE", "MENOR_QUE"]),
  valor: z.string().min(1),
});

const painelSchema = z.object({
  nome: z.string().min(1),
  dataset: z.string().min(1),
  filtros: z.array(filtroSchema).default([]),
});

rotaPainel.post("/", async (req: Request, res: Response) => {
  const parsed = painelSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { nome, dataset, filtros } = parsed.data;
  const resultado = await salvarPainel(nome, dataset, filtros);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "PAINEL_INVALIDO", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies PainelSalvo });
});

rotaPainel.get("/", async (_req: Request, res: Response) => {
  const resultado = await listarPaineis();
  return res.json({ ok: true, data: resultado.dados ?? ([] as PainelSalvo[]) });
});

const previewQuerySchema = z.object({
  dataset: z.string().min(1),
  filtros: z.string().optional(), // JSON serializado de FiltroPainel[]
});

rotaPainel.get("/preview", async (req: Request, res: Response) => {
  const parsed = previewQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const dataset = obterDataset(parsed.data.dataset);
  if (!dataset) {
    return respostaErro(res, 404, "DATASET_INEXISTENTE", `Dataset não encontrado: "${parsed.data.dataset}". Consulte GET /api/bi/datasets.`);
  }

  let filtros: FiltroPainel[] = [];
  if (parsed.data.filtros) {
    try {
      filtros = filtroSchema.array().parse(JSON.parse(parsed.data.filtros));
    } catch {
      return respostaErro(res, 400, "FILTROS_INVALIDOS", "O parâmetro 'filtros' deve ser um JSON válido de FiltroPainel[].");
    }
  }

  const dadosAoVivo = (await buscarDadosDataset(dataset.nome)) ?? [];
  const dadosFiltrados = aplicarFiltros(dadosAoVivo, filtros);
  return res.json({ ok: true, dataset: dataset.nome, total: dadosAoVivo.length, totalFiltrado: dadosFiltrados.length, data: dadosFiltrados });
});
