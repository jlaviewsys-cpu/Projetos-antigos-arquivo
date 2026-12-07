// GET/POST /api/recrutamento/* — R44: recrutamento e seleção.
// Vaga, candidato e motivos de decisão vêm de dado arbitrário informado na hora (cláusula
// 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { Candidatura, Vaga } from "@gestao/types";
import { criarVaga, decidirCandidatura, encerrarVaga, inscreverCandidato, listarCandidaturas, listarVagas } from "../recrutamento/index.js";

export const rotaRecrutamento = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const vagaSchema = z.object({
  titulo: z.string().min(1),
  requisitos: z.string().min(1),
  atribuicoes: z.string().min(1),
  numeroVagas: z.coerce.number().int().positive(),
});

rotaRecrutamento.post("/vagas", async (req: Request, res: Response) => {
  const parsed = vagaSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { titulo, requisitos, atribuicoes, numeroVagas } = parsed.data;
  const resultado = await criarVaga(titulo, requisitos, atribuicoes, numeroVagas);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies Vaga });
});

rotaRecrutamento.get("/vagas", async (_req: Request, res: Response) => {
  const resultado = await listarVagas();
  return res.json({ ok: true, data: resultado.dados ?? ([] as Vaga[]) });
});

rotaRecrutamento.post("/vagas/:id/encerrar", async (req: Request, res: Response) => {
  const resultado = await encerrarVaga(req.params.id);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  return res.json({ ok: true, data: resultado.dados satisfies Vaga });
});

const candidaturaSchema = z.object({
  vagaId: z.string().min(1),
  nomeCandidato: z.string().min(1),
  contato: z.string().min(1),
});

rotaRecrutamento.post("/candidaturas", async (req: Request, res: Response) => {
  const parsed = candidaturaSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { vagaId, nomeCandidato, contato } = parsed.data;
  const resultado = await inscreverCandidato(vagaId, nomeCandidato, contato);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "INSCRICAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies Candidatura });
});

rotaRecrutamento.get("/candidaturas", async (req: Request, res: Response) => {
  const vagaId = typeof req.query.vagaId === "string" ? req.query.vagaId : undefined;
  const resultado = await listarCandidaturas(vagaId);
  return res.json({ ok: true, data: resultado.dados ?? ([] as Candidatura[]) });
});

const decisaoSchema = z.object({
  statusNovo: z.enum(["APROVADO_TRIAGEM", "REPROVADO_TRIAGEM", "SELECIONADO", "NAO_SELECIONADO", "ADMITIDO"]),
  motivo: z.string().optional(),
});

rotaRecrutamento.post("/candidaturas/:id/decidir", async (req: Request, res: Response) => {
  const parsed = decisaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { statusNovo, motivo } = parsed.data;
  const resultado = await decidirCandidatura(req.params.id, statusNovo, motivo);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "TRANSICAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.json({ ok: true, data: resultado.dados satisfies Candidatura });
});
