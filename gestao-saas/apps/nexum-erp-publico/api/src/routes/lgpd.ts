// GET/POST /api/lgpd/* — R30: anonimização/exclusão lógica de um registro indicado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { SolicitacaoAnonimizacao } from "@gestao/types";
import { CAMPOS_ANONIMIZAVEIS, anonimizarRegistro, listarAnonimizacoes } from "../lgpd/index.js";

export const rotaLgpd = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

rotaLgpd.get("/campos-anonimizaveis", (_req: Request, res: Response) => {
  return res.json({ ok: true, data: CAMPOS_ANONIMIZAVEIS });
});

const anonimizacaoSchema = z.object({
  entidade: z.enum(["empregado", "dependente", "beneficiario"]),
  entidadeId: z.string().min(1),
  campos: z.array(z.string()).min(1),
});

rotaLgpd.post("/anonimizar", async (req: Request, res: Response) => {
  const parsed = anonimizacaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { entidade, entidadeId, campos } = parsed.data;
  const resultado = await anonimizarRegistro(entidade, entidadeId, campos);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "ANONIMIZACAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies SolicitacaoAnonimizacao });
});

rotaLgpd.get("/anonimizacoes", async (_req: Request, res: Response) => {
  const resultado = await listarAnonimizacoes();
  return res.json({ ok: true, data: resultado.dados ?? ([] as SolicitacaoAnonimizacao[]) });
});
