// GET/POST /api/workflow/* — R50: motor de workflow/BPM genérico e reutilizável.
// Nome do fluxo, etapas, entidade referenciada e decisões vêm de dado arbitrário
// informado na hora (cláusula 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { WorkflowDefinicao, WorkflowInstancia } from "@gestao/types";
import { criarDefinicao, decidirEtapa, iniciarInstancia, listarDefinicoes, listarInstancias } from "../workflow/index.js";

export const rotaWorkflow = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const definicaoSchema = z.object({
  nome: z.string().min(1),
  etapas: z
    .array(z.object({ nome: z.string().min(1), aprovador: z.string().min(1) }))
    .min(1, "informe ao menos 1 etapa"),
});

rotaWorkflow.post("/definicoes", async (req: Request, res: Response) => {
  const parsed = definicaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await criarDefinicao(parsed.data.nome, parsed.data.etapas);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies WorkflowDefinicao });
});

rotaWorkflow.get("/definicoes", async (_req: Request, res: Response) => {
  const resultado = await listarDefinicoes();
  return res.json({ ok: true, data: resultado.dados ?? ([] as WorkflowDefinicao[]) });
});

const instanciaSchema = z.object({
  definicaoId: z.string().min(1),
  entidadeTipo: z.enum(["CONTRATO", "COMPRA", "FERIAS", "OUTRO"]),
  entidadeId: z.string().min(1),
  detalhes: z.record(z.unknown()).optional(),
});

rotaWorkflow.post("/instancias", async (req: Request, res: Response) => {
  const parsed = instanciaSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { definicaoId, entidadeTipo, entidadeId, detalhes } = parsed.data;
  const resultado = await iniciarInstancia(definicaoId, entidadeTipo, entidadeId, detalhes ?? {});
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies WorkflowInstancia });
});

rotaWorkflow.get("/instancias", async (_req: Request, res: Response) => {
  const resultado = await listarInstancias();
  return res.json({ ok: true, data: resultado.dados ?? ([] as WorkflowInstancia[]) });
});

const decisaoSchema = z.object({
  decisorNome: z.string().min(1),
  aprovar: z.boolean(),
  justificativa: z.string().optional(),
});

rotaWorkflow.post("/instancias/:id/decidir", async (req: Request, res: Response) => {
  const parsed = decisaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { decisorNome, aprovar, justificativa } = parsed.data;
  const resultado = await decidirEtapa(req.params.id, decisorNome, aprovar, justificativa);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "DECISAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.json({ ok: true, data: resultado.dados satisfies WorkflowInstancia });
});
