// GET/POST /api/protocolo/* — R53: protocolo e tramitação de processos.
// Assunto, interessado, setor, prazo e observação vêm de dado arbitrário informado na hora
// (cláusula 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { Processo } from "@gestao/types";
import { arquivarProcesso, autuarProcesso, buscarProcessos, concluirProcesso, tramitarProcesso } from "../protocolo/index.js";

export const rotaProtocolo = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const processoSchema = z.object({
  assunto: z.string().min(1),
  interessado: z.string().min(1),
  setorOrigem: z.string().min(1),
  prazoDias: z.coerce.number().int().positive(),
  dataAutuacao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data de autuação deve ser AAAA-MM-DD"),
});

rotaProtocolo.post("/processos", async (req: Request, res: Response) => {
  const parsed = processoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { assunto, interessado, setorOrigem, prazoDias, dataAutuacao } = parsed.data;
  const resultado = await autuarProcesso(assunto, interessado, setorOrigem, prazoDias, dataAutuacao);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies Processo });
});

rotaProtocolo.get("/processos", async (req: Request, res: Response) => {
  const busca = typeof req.query.busca === "string" ? req.query.busca : undefined;
  const resultado = await buscarProcessos(busca);
  return res.json({ ok: true, data: resultado.dados ?? ([] as Processo[]) });
});

const tramitarSchema = z.object({
  setorDestino: z.string().min(1),
  observacao: z.string().optional(),
});

rotaProtocolo.post("/processos/:id/tramitar", async (req: Request, res: Response) => {
  const parsed = tramitarSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await tramitarProcesso(req.params.id, parsed.data.setorDestino, parsed.data.observacao);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "TRANSICAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.json({ ok: true, data: resultado.dados satisfies Processo });
});

async function finalizar(res: Response, fn: (id: string) => Promise<{ persistido: boolean; motivo?: string; dados?: Processo }>, id: string) {
  const resultado = await fn(id);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "TRANSICAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  return res.json({ ok: true, data: resultado.dados satisfies Processo });
}

rotaProtocolo.post("/processos/:id/concluir", (req: Request, res: Response) => finalizar(res, concluirProcesso, req.params.id));
rotaProtocolo.post("/processos/:id/arquivar", (req: Request, res: Response) => finalizar(res, arquivarProcesso, req.params.id));
