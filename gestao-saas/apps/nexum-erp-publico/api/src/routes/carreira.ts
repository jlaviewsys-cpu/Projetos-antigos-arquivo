// GET/POST /api/carreira/* — R45: carreira e mobilidade interna.
// Cargo, níveis, setor e motivo vêm de dado arbitrário informado na hora (cláusula 5.5) —
// nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { PlanoCarreira, PosicaoCarreira } from "@gestao/types";
import { criarPlanoCarreira, listarPlanosCarreira, listarPosicoes, posicionarEmpregado, progredirNivel, registrarMobilidade } from "../carreira/index.js";

export const rotaCarreira = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const nivelSchema = z.object({
  nome: z.string().min(1),
  salarioMinimo: z.coerce.number().positive(),
  salarioMaximo: z.coerce.number().positive(),
  tempoMinimoMeses: z.coerce.number().int().nonnegative(),
});

const planoSchema = z.object({
  cargo: z.string().min(1),
  niveis: z.array(nivelSchema).min(1, "informe ao menos 1 nível"),
});

rotaCarreira.post("/planos", async (req: Request, res: Response) => {
  const parsed = planoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await criarPlanoCarreira(parsed.data.cargo, parsed.data.niveis);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies PlanoCarreira });
});

rotaCarreira.get("/planos", async (_req: Request, res: Response) => {
  const resultado = await listarPlanosCarreira();
  return res.json({ ok: true, data: resultado.dados ?? ([] as PlanoCarreira[]) });
});

const posicaoSchema = z.object({
  empregadoId: z.string().min(1),
  planoId: z.string().min(1),
  setorAtual: z.string().min(1),
  dataInicioNivel: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data deve ser AAAA-MM-DD"),
});

rotaCarreira.post("/posicoes", async (req: Request, res: Response) => {
  const parsed = posicaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { empregadoId, planoId, setorAtual, dataInicioNivel } = parsed.data;
  const resultado = await posicionarEmpregado(empregadoId, planoId, setorAtual, dataInicioNivel);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "POSICAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies PosicaoCarreira });
});

rotaCarreira.get("/posicoes", async (_req: Request, res: Response) => {
  const resultado = await listarPosicoes();
  return res.json({ ok: true, data: resultado.dados ?? ([] as PosicaoCarreira[]) });
});

rotaCarreira.post("/posicoes/:empregadoId/progredir", async (req: Request, res: Response) => {
  const resultado = await progredirNivel(req.params.empregadoId);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "PROGRESSAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.json({ ok: true, data: resultado.dados satisfies PosicaoCarreira });
});

const mobilidadeSchema = z.object({
  setorNovo: z.string().min(1),
  motivo: z.string().min(1),
});

rotaCarreira.post("/posicoes/:empregadoId/mobilidade", async (req: Request, res: Response) => {
  const parsed = mobilidadeSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await registrarMobilidade(req.params.empregadoId, parsed.data.setorNovo, parsed.data.motivo);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "MOBILIDADE_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.json({ ok: true, data: resultado.dados satisfies PosicaoCarreira });
});
