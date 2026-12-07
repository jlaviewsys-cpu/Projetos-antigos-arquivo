// GET/POST /api/contratos/* — R23: contrato com reajuste por índice (ex.:
// IPC-FIPE) e alerta de vencimento. Índice, datas e limiar de alerta vêm de
// dado arbitrário informado na hora (cláusula 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { Contrato, ContratoDetalhado, ReajusteContrato } from "@gestao/types";
import { aplicarReajusteContrato, cadastrarContrato, listarAlertasVencimento, listarContratos, obterContratoDetalhado } from "../contratos/index.js";

export const rotaContratos = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const contratoSchema = z
  .object({
    numero: z.string().min(1),
    fornecedor: z.string().min(1),
    objeto: z.string().min(1),
    valorOriginal: z.coerce.number().positive(),
    dataInicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data de início deve ser AAAA-MM-DD"),
    dataVencimento: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data de vencimento deve ser AAAA-MM-DD"),
    indiceReajuste: z.string().min(1).default("IPC-FIPE"),
  })
  .refine((v) => v.dataVencimento > v.dataInicio, { message: "data de vencimento deve ser posterior à data de início", path: ["dataVencimento"] });

rotaContratos.post("/", async (req: Request, res: Response) => {
  const parsed = contratoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { numero, fornecedor, objeto, valorOriginal, dataInicio, dataVencimento, indiceReajuste } = parsed.data;
  const resultado = await cadastrarContrato(numero, fornecedor, objeto, valorOriginal, dataInicio, dataVencimento, indiceReajuste);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  const resp = { ok: true, data: resultado.dados satisfies Contrato };
  return res.status(201).json(resp);
});

rotaContratos.get("/", async (_req: Request, res: Response) => {
  const resultado = await listarContratos();
  return res.json({ ok: true, data: resultado.dados ?? ([] as Contrato[]) });
});

const reajusteSchema = z.object({
  percentualIndice: z.coerce.number(),
  dataAplicacao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data de aplicação deve ser AAAA-MM-DD"),
});

rotaContratos.post("/:numero/reajustes", async (req: Request, res: Response) => {
  const parsed = reajusteSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await aplicarReajusteContrato(req.params.numero, parsed.data.percentualIndice, parsed.data.dataAplicacao);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  const resp = { ok: true, data: resultado.dados satisfies ReajusteContrato };
  return res.status(201).json(resp);
});

const detalheQuerySchema = z.object({
  dataReferencia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data de referência deve ser AAAA-MM-DD"),
  limiarDias: z.coerce.number().int().positive().default(90),
});

rotaContratos.get("/:numero", async (req: Request, res: Response) => {
  const parsed = detalheQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await obterContratoDetalhado(req.params.numero, parsed.data.dataReferencia, parsed.data.limiarDias);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  const resp = { ok: true, data: resultado.dados satisfies ContratoDetalhado };
  return res.json(resp);
});

const alertasQuerySchema = z.object({
  dataReferencia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data de referência deve ser AAAA-MM-DD"),
  limiarDias: z.coerce.number().int().positive().default(90),
});

rotaContratos.get("/alertas/vencimento", async (req: Request, res: Response) => {
  const parsed = alertasQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await listarAlertasVencimento(parsed.data.dataReferencia, parsed.data.limiarDias);
  return res.json({ ok: true, data: resultado.dados ?? ([] as ContratoDetalhado[]) });
});
