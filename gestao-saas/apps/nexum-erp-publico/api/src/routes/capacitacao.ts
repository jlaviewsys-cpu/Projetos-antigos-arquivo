// GET/POST /api/capacitacao/* — R09: cadastro de curso de capacitação.
// Nome, modalidade, datas, vagas e a inscrição vêm de dado arbitrário informado na hora
// (cláusula 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { CursoCapacitacao, InscricaoCapacitacao } from "@gestao/types";
import { criarCurso, inscreverEmCurso, listarCursos } from "../capacitacao/index.js";

export const rotaCapacitacao = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const cursoSchema = z.object({
  nome: z.string().min(1),
  modalidade: z.enum(["PRESENCIAL", "EAD", "SEMIPRESENCIAL"]),
  cargaHoraria: z.coerce.number().positive(),
  dataInicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dataFim: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  vagas: z.coerce.number().int().positive(),
});

rotaCapacitacao.post("/cursos", async (req: Request, res: Response) => {
  const parsed = cursoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { nome, modalidade, cargaHoraria, dataInicio, dataFim, vagas } = parsed.data;
  const resultado = await criarCurso(nome, modalidade, cargaHoraria, dataInicio, dataFim, vagas);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies CursoCapacitacao });
});

rotaCapacitacao.get("/cursos", async (_req: Request, res: Response) => {
  const resultado = await listarCursos();
  return res.json({ ok: true, data: resultado.dados ?? ([] as CursoCapacitacao[]) });
});

const inscricaoSchema = z.object({
  cursoId: z.string().min(1),
  empregadoId: z.string().min(1),
});

rotaCapacitacao.post("/inscricoes", async (req: Request, res: Response) => {
  const parsed = inscricaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await inscreverEmCurso(parsed.data.cursoId, parsed.data.empregadoId);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "INSCRICAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies InscricaoCapacitacao });
});
