// GET/POST /api/grc/* — R52: GRC — portal do fornecedor (R21) + trilha de auditoria (R34).
// Fornecedor, documento e filtros de auditoria vêm de dado arbitrário informado na hora
// (cláusula 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { EventoAuditoria, Fornecedor } from "@gestao/types";
import { cadastrarFornecedor, enviarDocumento, listarFornecedores, listarTrilhaAuditoria } from "../grc/index.js";

export const rotaGrc = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const fornecedorSchema = z.object({
  nome: z.string().min(1),
  cnpj: z.string().min(1),
});

rotaGrc.post("/fornecedores", async (req: Request, res: Response) => {
  const parsed = fornecedorSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await cadastrarFornecedor(parsed.data.nome, parsed.data.cnpj);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies Fornecedor });
});

rotaGrc.get("/fornecedores", async (_req: Request, res: Response) => {
  const resultado = await listarFornecedores();
  return res.json({ ok: true, data: resultado.dados ?? ([] as Fornecedor[]) });
});

const documentoSchema = z.object({
  tipo: z.enum(["NF", "CND"]),
  referencia: z.string().min(1),
  dataValidade: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});

rotaGrc.post("/fornecedores/:id/documentos", async (req: Request, res: Response) => {
  const parsed = documentoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { tipo, referencia, dataValidade } = parsed.data;
  const resultado = await enviarDocumento(req.params.id, tipo, referencia, dataValidade ?? null);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "DOCUMENTO_INVALIDO", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies Fornecedor });
});

rotaGrc.get("/auditoria", async (req: Request, res: Response) => {
  const entidade = typeof req.query.entidade === "string" ? req.query.entidade : undefined;
  const entidadeId = typeof req.query.entidadeId === "string" ? req.query.entidadeId : undefined;
  const resultado = await listarTrilhaAuditoria(entidade, entidadeId);
  return res.json({ ok: true, data: resultado.dados ?? ([] as EventoAuditoria[]) });
});
