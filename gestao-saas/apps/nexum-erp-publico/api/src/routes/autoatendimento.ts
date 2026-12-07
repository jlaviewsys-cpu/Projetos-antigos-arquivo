// GET/POST /api/autoatendimento/* — R48: portal de autoatendimento (self-service).
// Empregado/tipo/justificativa vêm de dado arbitrário informado na hora (cláusula 5.5).
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { EmpregadoResumo, SolicitacaoAutoatendimento } from "@gestao/types";
import { criarSolicitacao, decidirSolicitacao, listarEmpregados, listarSolicitacoes } from "../autoatendimento/index.js";

export const rotaAutoatendimento = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

rotaAutoatendimento.get("/empregados", async (_req: Request, res: Response) => {
  const resultado = await listarEmpregados();
  return res.json({ ok: true, data: resultado.dados ?? ([] as EmpregadoResumo[]) });
});

const solicitacaoSchema = z.object({
  empregadoId: z.string().min(1),
  tipo: z.enum(["FERIAS", "DECLARACAO_VINCULO", "ALTERACAO_DADOS", "BENEFICIO", "OUTRO"]),
  descricao: z.string().min(1),
});

rotaAutoatendimento.post("/", async (req: Request, res: Response) => {
  const parsed = solicitacaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { empregadoId, tipo, descricao } = parsed.data;
  const resultado = await criarSolicitacao(empregadoId, tipo, descricao);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies SolicitacaoAutoatendimento });
});

rotaAutoatendimento.get("/", async (_req: Request, res: Response) => {
  const resultado = await listarSolicitacoes();
  return res.json({ ok: true, data: resultado.dados ?? ([] as SolicitacaoAutoatendimento[]) });
});

const decisaoSchema = z.object({
  decisorId: z.string().min(1),
  aprovar: z.boolean(),
  justificativa: z.string().optional(),
});

rotaAutoatendimento.post("/:id/decidir", async (req: Request, res: Response) => {
  const parsed = decisaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { decisorId, aprovar, justificativa } = parsed.data;
  const resultado = await decidirSolicitacao(req.params.id, decisorId, aprovar, justificativa);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "DECISAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.json({ ok: true, data: resultado.dados satisfies SolicitacaoAutoatendimento });
});
