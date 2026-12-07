// GET/POST /api/jornadas/* — R04: cadastro de diversas jornadas de trabalho.
// Nome, dias, horários e carga horária vêm de dado arbitrário informado na hora (cláusula
// 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { JornadaTrabalho } from "@gestao/types";
import { atribuirJornada, criarJornada, listarEmpregadosComJornada, listarJornadas } from "../jornada/index.js";

export const rotaJornada = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const jornadaSchema = z.object({
  nome: z.string().min(1),
  diasSemana: z.array(z.enum(["SEG", "TER", "QUA", "QUI", "SEX", "SAB", "DOM"])).min(1),
  horarioEntrada: z.string().min(1),
  horarioSaida: z.string().min(1),
  cargaHorariaSemanal: z.coerce.number().positive(),
});

rotaJornada.post("/", async (req: Request, res: Response) => {
  const parsed = jornadaSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { nome, diasSemana, horarioEntrada, horarioSaida, cargaHorariaSemanal } = parsed.data;
  const resultado = await criarJornada(nome, diasSemana, horarioEntrada, horarioSaida, cargaHorariaSemanal);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "JORNADA_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies JornadaTrabalho });
});

rotaJornada.get("/", async (_req: Request, res: Response) => {
  const resultado = await listarJornadas();
  return res.json({ ok: true, data: resultado.dados ?? ([] as JornadaTrabalho[]) });
});

rotaJornada.get("/empregados", async (_req: Request, res: Response) => {
  const resultado = await listarEmpregadosComJornada();
  return res.json({ ok: true, data: resultado.dados ?? [] });
});

const atribuirSchema = z.object({
  empregadoId: z.string().min(1),
  jornadaId: z.string().min(1),
});

rotaJornada.post("/atribuir", async (req: Request, res: Response) => {
  const parsed = atribuirSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await atribuirJornada(parsed.data.empregadoId, parsed.data.jornadaId);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "ATRIBUICAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.json({ ok: true, data: resultado.dados });
});
