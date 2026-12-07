// GET/POST /api/viabilidade/* — R19: viabilidade econômica de investimento
// (VPL/TIR/Payback). Premissas (investimento, fluxos de caixa, TMA) vêm de
// dado arbitrário informado na hora (cláusula 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { AnaliseViabilidade } from "@gestao/types";
import { analisarViabilidade, listarAnalisesViabilidade } from "../viabilidade/index.js";

export const rotaViabilidade = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const analiseSchema = z.object({
  nome: z.string().min(1),
  investimentoInicial: z.coerce.number().positive(),
  fluxosCaixa: z.array(z.coerce.number()).min(1, "informe ao menos 1 período de fluxo de caixa"),
  taxaMinimaAtratividade: z.coerce.number(),
});

rotaViabilidade.post("/analises", async (req: Request, res: Response) => {
  const parsed = analiseSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { nome, investimentoInicial, fluxosCaixa, taxaMinimaAtratividade } = parsed.data;
  const resultado = await analisarViabilidade(nome, investimentoInicial, fluxosCaixa, taxaMinimaAtratividade);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  const resp = { ok: true, data: resultado.dados satisfies AnaliseViabilidade };
  return res.status(201).json(resp);
});

rotaViabilidade.get("/analises", async (_req: Request, res: Response) => {
  const resultado = await listarAnalisesViabilidade();
  return res.json({ ok: true, data: resultado.dados ?? ([] as AnaliseViabilidade[]) });
});
