// GET/POST /api/preditivo/* — R49: dashboards preditivos.
// Nome da série, pontos históricos e horizonte de projeção vêm de dado arbitrário informado
// na hora (cláusula 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { ProjecaoPreditiva } from "@gestao/types";
import { criarSeriePreditiva, listarSeriesPreditivas } from "../preditivo/index.js";

export const rotaPreditivo = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const serieSchema = z.object({
  nome: z.string().min(1),
  pontos: z
    .array(z.object({ periodo: z.string().regex(/^\d{4}-\d{2}$/, "período deve ser AAAA-MM"), valor: z.coerce.number() }))
    .min(2, "informe ao menos 2 pontos históricos"),
  periodosFuturos: z.coerce.number().int().positive(),
});

rotaPreditivo.post("/series", async (req: Request, res: Response) => {
  const parsed = serieSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { nome, pontos, periodosFuturos } = parsed.data;
  const resultado = await criarSeriePreditiva(nome, pontos, periodosFuturos);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "SERIE_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies ProjecaoPreditiva });
});

rotaPreditivo.get("/series", async (_req: Request, res: Response) => {
  const resultado = await listarSeriesPreditivas();
  return res.json({ ok: true, data: resultado.dados ?? ([] as ProjecaoPreditiva[]) });
});
