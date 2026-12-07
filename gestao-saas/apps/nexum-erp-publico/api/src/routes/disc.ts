// GET/POST /api/disc/* — R46: avaliação comportamental (perfil DISC).
// Respostas de cada bloco vêm de dado arbitrário informado na hora (cláusula 5.5) — nada
// pré-carregado; o instrumento (textos das afirmações) é conteúdo estático da tela, não de
// negócio.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { AvaliacaoDisc } from "@gestao/types";
import { aplicarAvaliacaoDisc, listarAvaliacoesDisc } from "../disc/index.js";

export const rotaDisc = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const respostaSchema = z.object({
  blocoIndex: z.number().int().nonnegative(),
  maisLetra: z.enum(["D", "I", "S", "C"]),
  menosLetra: z.enum(["D", "I", "S", "C"]),
});

const avaliacaoSchema = z.object({
  empregadoId: z.string().min(1),
  respostas: z.array(respostaSchema).min(1, "informe ao menos 1 resposta"),
});

rotaDisc.post("/avaliacoes", async (req: Request, res: Response) => {
  const parsed = avaliacaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { empregadoId, respostas } = parsed.data;
  const resultado = await aplicarAvaliacaoDisc(empregadoId, respostas);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "RESPOSTAS_INVALIDAS", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies AvaliacaoDisc });
});

rotaDisc.get("/avaliacoes", async (req: Request, res: Response) => {
  const empregadoId = typeof req.query.empregadoId === "string" ? req.query.empregadoId : undefined;
  const resultado = await listarAvaliacoesDisc(empregadoId);
  return res.json({ ok: true, data: resultado.dados ?? ([] as AvaliacaoDisc[]) });
});
