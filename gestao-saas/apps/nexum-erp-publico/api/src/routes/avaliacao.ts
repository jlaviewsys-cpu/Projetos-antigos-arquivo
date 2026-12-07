// GET/POST /api/avaliacao/* — R10: avaliação de desempenho do empregado (genérica).
// Critérios, pesos e notas vêm de dado arbitrário informado na hora (cláusula 5.5).
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { AvaliacaoDesempenho } from "@gestao/types";
import { aplicarAvaliacaoDesempenho, listarAvaliacoesDesempenho } from "../avaliacao/index.js";

export const rotaAvaliacao = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const criterioSchema = z.object({
  nome: z.string().min(1),
  nota: z.coerce.number(),
  peso: z.coerce.number(),
});

const avaliacaoSchema = z.object({
  empregadoId: z.string().min(1),
  avaliadorNome: z.string().min(1),
  periodo: z.string().min(1),
  criterios: z.array(criterioSchema).min(1),
});

rotaAvaliacao.post("/", async (req: Request, res: Response) => {
  const parsed = avaliacaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { empregadoId, avaliadorNome, periodo, criterios } = parsed.data;
  const resultado = await aplicarAvaliacaoDesempenho(empregadoId, avaliadorNome, periodo, criterios);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "AVALIACAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies AvaliacaoDesempenho });
});

rotaAvaliacao.get("/", async (req: Request, res: Response) => {
  const empregadoId = typeof req.query.empregadoId === "string" ? req.query.empregadoId : undefined;
  const resultado = await listarAvaliacoesDesempenho(empregadoId);
  return res.json({ ok: true, data: resultado.dados ?? ([] as AvaliacaoDesempenho[]) });
});
