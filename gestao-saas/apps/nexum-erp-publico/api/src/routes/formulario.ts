// POST/GET /api/formularios/* — R39: form builder genérico.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { FormularioPublicado, RespostaFormulario } from "@gestao/types";
import { criarFormulario, listarFormularios, listarRespostas, responderFormulario } from "../formulario/index.js";

export const rotaFormulario = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const campoSchema = z.object({
  id: z.string().min(1),
  rotulo: z.string().min(1),
  tipo: z.enum(["TEXTO", "NUMERO", "DATA", "SELECAO"]),
  obrigatorio: z.boolean(),
  opcoes: z.array(z.string()).optional(),
});

const formularioSchema = z.object({
  titulo: z.string().min(1),
  descricao: z.string().default(""),
  campos: z.array(campoSchema).min(1),
});

rotaFormulario.post("/", async (req: Request, res: Response) => {
  const parsed = formularioSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { titulo, descricao, campos } = parsed.data;
  const resultado = await criarFormulario(titulo, descricao, campos);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "FORMULARIO_INVALIDO", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies FormularioPublicado });
});

rotaFormulario.get("/", async (_req: Request, res: Response) => {
  const resultado = await listarFormularios();
  return res.json({ ok: true, data: resultado.dados ?? ([] as FormularioPublicado[]) });
});

const respostaSchema = z.object({
  respostas: z.record(z.string(), z.string()),
});

rotaFormulario.post("/:id/respostas", async (req: Request, res: Response) => {
  const parsed = respostaSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await responderFormulario(req.params.id, parsed.data.respostas);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "RESPOSTA_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies RespostaFormulario });
});

rotaFormulario.get("/:id/respostas", async (req: Request, res: Response) => {
  const resultado = await listarRespostas(req.params.id);
  return res.json({ ok: true, data: resultado.dados ?? ([] as RespostaFormulario[]) });
});
