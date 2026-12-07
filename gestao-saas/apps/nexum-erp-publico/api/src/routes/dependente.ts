// GET/POST /api/dependente/* — R13: cadastro de dependente do empregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { Dependente } from "@gestao/types";
import { cadastrarDependente, listarDependentes } from "../dependente/index.js";

export const rotaDependente = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const dependenteSchema = z.object({
  empregadoId: z.string().min(1),
  nome: z.string().min(1),
  dataNascimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  parentesco: z.enum(["FILHO", "CONJUGE", "ENTEADO", "OUTRO"]),
});

rotaDependente.post("/", async (req: Request, res: Response) => {
  const parsed = dependenteSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { empregadoId, nome, dataNascimento, parentesco } = parsed.data;
  const resultado = await cadastrarDependente(empregadoId, nome, dataNascimento, parentesco);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "DEPENDENTE_INVALIDO", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies Dependente });
});

rotaDependente.get("/", async (req: Request, res: Response) => {
  const empregadoId = typeof req.query.empregadoId === "string" ? req.query.empregadoId : undefined;
  const resultado = await listarDependentes(empregadoId);
  return res.json({ ok: true, data: resultado.dados ?? ([] as Dependente[]) });
});
