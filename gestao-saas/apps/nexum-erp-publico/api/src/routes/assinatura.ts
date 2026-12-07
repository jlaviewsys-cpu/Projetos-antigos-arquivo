// GET/POST /api/assinaturas/* — R06: assinatura eletrônica do espelho de ponto.
// Empregado, competência, papel e nome do assinante vêm de dado arbitrário informado na
// hora (cláusula 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { AssinaturaEspelhoPonto } from "@gestao/types";
import { assinarEspelho, listarAssinaturas } from "../assinatura/index.js";

export const rotaAssinatura = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const assinaturaSchema = z.object({
  empregadoId: z.string().min(1),
  competencia: z.string().regex(/^\d{4}-\d{2}$/, "competência deve ser AAAA-MM"),
  papel: z.enum(["EMPREGADO", "CHEFIA"]),
  nomeAssinante: z.string().min(1),
});

rotaAssinatura.post("/", async (req: Request, res: Response) => {
  const parsed = assinaturaSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { empregadoId, competencia, papel, nomeAssinante } = parsed.data;
  const resultado = await assinarEspelho(empregadoId, competencia, papel, nomeAssinante);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "ASSINATURA_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies AssinaturaEspelhoPonto });
});

rotaAssinatura.get("/", async (req: Request, res: Response) => {
  const empregadoId = typeof req.query.empregadoId === "string" ? req.query.empregadoId : undefined;
  const competencia = typeof req.query.competencia === "string" ? req.query.competencia : undefined;
  const resultado = await listarAssinaturas(empregadoId, competencia);
  return res.json({ ok: true, data: resultado.dados ?? ([] as AssinaturaEspelhoPonto[]) });
});
