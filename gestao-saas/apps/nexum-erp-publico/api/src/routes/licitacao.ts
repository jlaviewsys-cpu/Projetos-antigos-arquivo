// GET/POST /api/licitacao/* — R43: licitação e pregão eletrônico interno.
// Itens, lances e datas vêm de dado arbitrário informado na hora (cláusula
// 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { AtaLicitacao, Licitacao, ResultadoLance } from "@gestao/types";
import { abrirSessao, adjudicar, criarLicitacao, encerrarSessao, homologar, listarLicitacoes, obterAta, registrarLance } from "../licitacao/index.js";

export const rotaLicitacao = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const licitacaoSchema = z.object({
  numero: z.string().min(1),
  objeto: z.string().min(1),
  modalidade: z.string().min(1).default("Pregão Eletrônico"),
  dataAbertura: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data de abertura deve ser AAAA-MM-DD"),
  itens: z
    .array(
      z.object({
        descricao: z.string().min(1),
        quantidade: z.coerce.number().positive(),
        valorEstimado: z.coerce.number().positive(),
      })
    )
    .min(1, "informe ao menos 1 item"),
});

rotaLicitacao.post("/", async (req: Request, res: Response) => {
  const parsed = licitacaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { numero, objeto, modalidade, dataAbertura, itens } = parsed.data;
  const resultado = await criarLicitacao(numero, objeto, modalidade, dataAbertura, itens);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  const resp = { ok: true, data: resultado.dados satisfies Licitacao };
  return res.status(201).json(resp);
});

rotaLicitacao.get("/", async (_req: Request, res: Response) => {
  const resultado = await listarLicitacoes();
  return res.json({ ok: true, data: resultado.dados ?? ([] as Licitacao[]) });
});

async function transicao(res: Response, fn: (numero: string) => Promise<{ persistido: boolean; motivo?: string; dados?: Licitacao }>, numero: string) {
  const resultado = await fn(numero);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "TRANSICAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.json({ ok: true, data: resultado.dados satisfies Licitacao });
}

rotaLicitacao.post("/:numero/abrir-sessao", (req: Request, res: Response) => transicao(res, abrirSessao, req.params.numero));
rotaLicitacao.post("/:numero/encerrar-sessao", (req: Request, res: Response) => transicao(res, encerrarSessao, req.params.numero));
rotaLicitacao.post("/:numero/homologar", (req: Request, res: Response) => transicao(res, homologar, req.params.numero));
rotaLicitacao.post("/:numero/adjudicar", (req: Request, res: Response) => transicao(res, adjudicar, req.params.numero));

const lanceSchema = z.object({
  itemId: z.string().min(1),
  fornecedor: z.string().min(1),
  valor: z.coerce.number().positive(),
});

rotaLicitacao.post("/:numero/lances", async (req: Request, res: Response) => {
  const parsed = lanceSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await registrarLance(req.params.numero, parsed.data.itemId, parsed.data.fornecedor, parsed.data.valor);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  const resp = { ok: true, data: resultado.dados satisfies ResultadoLance };
  return res.status(201).json(resp);
});

rotaLicitacao.get("/:numero/ata", async (req: Request, res: Response) => {
  const resultado = await obterAta(req.params.numero);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  const resp = { ok: true, data: resultado.dados satisfies AtaLicitacao };
  return res.json(resp);
});
