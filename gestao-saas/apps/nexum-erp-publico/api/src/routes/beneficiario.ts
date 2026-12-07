// GET/POST /api/beneficiario/* — R12: cadastro de beneficiário e envio de documento para reembolso.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { Beneficiario, SolicitacaoReembolso } from "@gestao/types";
import { cadastrarBeneficiario, enviarSolicitacaoReembolso, listarBeneficiarios, listarSolicitacoesReembolso } from "../beneficiario/index.js";

export const rotaBeneficiario = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const beneficiarioSchema = z.object({
  empregadoId: z.string().min(1),
  nome: z.string().min(1),
  cpf: z.string().min(1),
  tipo: z.enum(["TITULAR", "DEPENDENTE"]),
});

rotaBeneficiario.post("/", async (req: Request, res: Response) => {
  const parsed = beneficiarioSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { empregadoId, nome, cpf, tipo } = parsed.data;
  const resultado = await cadastrarBeneficiario(empregadoId, nome, cpf, tipo);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "BENEFICIARIO_INVALIDO", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies Beneficiario });
});

rotaBeneficiario.get("/", async (req: Request, res: Response) => {
  const empregadoId = typeof req.query.empregadoId === "string" ? req.query.empregadoId : undefined;
  const resultado = await listarBeneficiarios(empregadoId);
  return res.json({ ok: true, data: resultado.dados ?? ([] as Beneficiario[]) });
});

const reembolsoSchema = z.object({
  beneficiarioId: z.string().min(1),
  descricao: z.string().min(1),
  valor: z.coerce.number(),
  documentoNome: z.string().min(1),
  documentoTipo: z.string().min(1),
  documentoBase64: z.string().min(1),
});

rotaBeneficiario.post("/reembolsos", async (req: Request, res: Response) => {
  const parsed = reembolsoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { beneficiarioId, descricao, valor, documentoNome, documentoTipo, documentoBase64 } = parsed.data;
  const resultado = await enviarSolicitacaoReembolso(beneficiarioId, descricao, valor, documentoNome, documentoTipo, documentoBase64);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "REEMBOLSO_INVALIDO", resultado.motivo ?? "falha desconhecida");
  }
  return res.status(201).json({ ok: true, data: resultado.dados satisfies SolicitacaoReembolso });
});

rotaBeneficiario.get("/reembolsos", async (_req: Request, res: Response) => {
  const resultado = await listarSolicitacoesReembolso();
  return res.json({ ok: true, data: resultado.dados ?? ([] as SolicitacaoReembolso[]) });
});
