// GET/POST /api/beneficios/* — R47: tipos específicos de benefício.
// Empregado, tipo, vigência, valor e detalhes vêm de dado arbitrário informado na hora
// (cláusula 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { BeneficioEspecifico } from "@gestao/types";
import { criarBeneficio, encerrarBeneficio, listarBeneficios } from "../beneficios/index.js";

export const rotaBeneficios = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const beneficioSchema = z.object({
  empregadoId: z.string().min(1),
  tipo: z.enum(["AUXILIO_CRECHE", "ASSISTENCIA_MEDICA", "ESTAGIO", "SST"]),
  dataInicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data de início deve ser AAAA-MM-DD"),
  dataFim: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  valorMensal: z.coerce.number().positive().nullable().optional(),
  detalhes: z.record(z.unknown()).optional(),
});

rotaBeneficios.post("/", async (req: Request, res: Response) => {
  const parsed = beneficioSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { empregadoId, tipo, dataInicio, dataFim, valorMensal, detalhes } = parsed.data;
  const resultado = await criarBeneficio(empregadoId, tipo, dataInicio, dataFim ?? null, valorMensal ?? null, detalhes ?? {});
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "BENEFICIO_INVALIDO", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies BeneficioEspecifico });
});

rotaBeneficios.get("/", async (req: Request, res: Response) => {
  const empregadoId = typeof req.query.empregadoId === "string" ? req.query.empregadoId : undefined;
  const resultado = await listarBeneficios(empregadoId);
  return res.json({ ok: true, data: resultado.dados ?? ([] as BeneficioEspecifico[]) });
});

const encerrarSchema = z.object({
  dataFim: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data fim deve ser AAAA-MM-DD"),
});

rotaBeneficios.post("/:id/encerrar", async (req: Request, res: Response) => {
  const parsed = encerrarSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await encerrarBeneficio(req.params.id, parsed.data.dataFim);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "ENCERRAMENTO_INVALIDO", resultado.motivo ?? "falha desconhecida");
  }
  return res.json({ ok: true, data: resultado.dados satisfies BeneficioEspecifico });
});
