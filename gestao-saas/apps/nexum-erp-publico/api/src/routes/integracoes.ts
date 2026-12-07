// GET/POST /api/integracoes/* — R51: motor de integrações plugável.
// Nome/tipo/configuração do conector e o payload de execução vêm de dado arbitrário
// informado na hora (cláusula 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { ConectorDefinicao, ExecucaoConector } from "@gestao/types";
import { criarConector, executarConector, listarConectores, listarExecucoes } from "../integracoes/index.js";

export const rotaIntegracoes = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const conectorSchema = z.object({
  nome: z.string().min(1),
  tipo: z.enum(["HTTP_WEBHOOK", "SIMULADO"]),
  configuracao: z.record(z.unknown()),
});

rotaIntegracoes.post("/conectores", async (req: Request, res: Response) => {
  const parsed = conectorSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { nome, tipo, configuracao } = parsed.data;
  const resultado = await criarConector(nome, tipo, configuracao);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, resultado.motivo?.includes("exige") || resultado.motivo?.includes("inválida") || resultado.motivo?.includes("desconhecido") ? 422 : 503, "CONECTOR_INVALIDO", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies ConectorDefinicao });
});

rotaIntegracoes.get("/conectores", async (_req: Request, res: Response) => {
  const resultado = await listarConectores();
  return res.json({ ok: true, data: resultado.dados ?? ([] as ConectorDefinicao[]) });
});

const execucaoSchema = z.object({
  payload: z.record(z.unknown()),
});

rotaIntegracoes.post("/conectores/:id/executar", async (req: Request, res: Response) => {
  const parsed = execucaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await executarConector(req.params.id, parsed.data.payload);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies ExecucaoConector });
});

rotaIntegracoes.get("/execucoes", async (_req: Request, res: Response) => {
  const resultado = await listarExecucoes();
  return res.json({ ok: true, data: resultado.dados ?? ([] as ExecucaoConector[]) });
});
