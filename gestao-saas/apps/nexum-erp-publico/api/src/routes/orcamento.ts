// GET/POST /api/orcamento/* — R16: cenário orçamentário (budget) e rolling
// forecast com novos índices. Centro de custo + orçamento anual + lançamentos
// vêm de dado arbitrário informado na hora (cláusula 5.5) — nada pré-carregado.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type { CentroCusto, LancamentoRealizado, OrcamentoAnual, RelatorioOrcamentario, SolicitacaoCompra } from "@gestao/types";
import {
  criarCentroCusto,
  decidirSolicitacao,
  definirOrcamentoAnual,
  gerarRelatorioOrcamentario,
  listarCentrosCusto,
  listarSolicitacoesCompra,
  registrarLancamentoRealizado,
  solicitarCompra,
} from "../orcamento/index.js";

export const rotaOrcamento = Router();

function respostaErro(res: Response, status: number, codigo: string, mensagem: string) {
  return res.status(status).json({ ok: false, error: { codigo, mensagem } });
}

const centroCustoSchema = z.object({
  codigo: z.string().min(1),
  nome: z.string().min(1),
});

rotaOrcamento.post("/centros-custo", async (req: Request, res: Response) => {
  const parsed = centroCustoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await criarCentroCusto(parsed.data.codigo, parsed.data.nome);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  const resp = { ok: true, data: resultado.dados satisfies CentroCusto };
  return res.status(201).json(resp);
});

rotaOrcamento.get("/centros-custo", async (_req: Request, res: Response) => {
  const resultado = await listarCentrosCusto();
  return res.json({ ok: true, data: resultado.dados ?? ([] as CentroCusto[]) });
});

const orcamentoSchema = z.object({
  centroCustoCodigo: z.string().min(1),
  exercicio: z.coerce.number().int().min(2000).max(2100),
  valorOrcadoAnual: z.coerce.number().positive(),
});

rotaOrcamento.post("/orcamento-anual", async (req: Request, res: Response) => {
  const parsed = orcamentoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await definirOrcamentoAnual(parsed.data.centroCustoCodigo, parsed.data.exercicio, parsed.data.valorOrcadoAnual);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  const resp = { ok: true, data: resultado.dados satisfies OrcamentoAnual };
  return res.status(201).json(resp);
});

const lancamentoSchema = z.object({
  centroCustoCodigo: z.string().min(1),
  competencia: z.string().regex(/^\d{4}-\d{2}$/, "competência deve ser AAAA-MM"),
  valor: z.coerce.number().positive(),
  descricao: z.string().min(1),
});

rotaOrcamento.post("/lancamentos", async (req: Request, res: Response) => {
  const parsed = lancamentoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await registrarLancamentoRealizado(
    parsed.data.centroCustoCodigo,
    parsed.data.competencia,
    parsed.data.valor,
    parsed.data.descricao
  );
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  const resp = { ok: true, data: resultado.dados satisfies LancamentoRealizado };
  return res.status(201).json(resp);
});

const relatorioQuerySchema = z.object({
  centroCustoCodigo: z.string().min(1),
  exercicio: z.coerce.number().int().min(2000).max(2100),
  competenciaReferencia: z.string().regex(/^\d{4}-\d{2}$/, "competência de referência deve ser AAAA-MM"),
  indice: z.coerce.number().positive().default(1),
});

rotaOrcamento.get("/relatorio", async (req: Request, res: Response) => {
  const parsed = relatorioQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const { centroCustoCodigo, exercicio, competenciaReferencia, indice } = parsed.data;
  const resultado = await gerarRelatorioOrcamentario(centroCustoCodigo, exercicio, competenciaReferencia, indice);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  const resp = { ok: true, data: resultado.dados satisfies RelatorioOrcamentario };
  return res.json(resp);
});

// R17 — Bloqueio/reserva orçamentária + workflow de aprovação. A solicitação
// nasce BLOQUEADA (nada reservado) se exceder o saldo disponível, ou
// PENDENTE (reservada) aguardando aprovação — sempre 201, o status é que
// diz o que aconteceu (o "print do alerta de bloqueio" vem do status).
const solicitacaoSchema = z.object({
  centroCustoCodigo: z.string().min(1),
  exercicio: z.coerce.number().int().min(2000).max(2100),
  valor: z.coerce.number().positive(),
  descricao: z.string().min(1),
});

rotaOrcamento.post("/solicitacoes-compra", async (req: Request, res: Response) => {
  const parsed = solicitacaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await solicitarCompra(parsed.data.centroCustoCodigo, parsed.data.exercicio, parsed.data.valor, parsed.data.descricao);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 503, "PERSISTENCIA_INDISPONIVEL", resultado.motivo ?? "falha desconhecida");
  }
  const resp = { ok: true, data: resultado.dados satisfies SolicitacaoCompra };
  return res.status(201).json(resp);
});

rotaOrcamento.get("/solicitacoes-compra", async (_req: Request, res: Response) => {
  const resultado = await listarSolicitacoesCompra();
  return res.json({ ok: true, data: resultado.dados ?? ([] as SolicitacaoCompra[]) });
});

const decisaoSchema = z.object({ aprovar: z.boolean() });

rotaOrcamento.post("/solicitacoes-compra/:id/decisao", async (req: Request, res: Response) => {
  const parsed = decisaoSchema.safeParse(req.body);
  if (!parsed.success) {
    return respostaErro(res, 400, "ENTRADA_INVALIDA", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  }
  const resultado = await decidirSolicitacao(req.params.id, parsed.data.aprovar);
  if (!resultado.persistido || !resultado.dados) {
    return respostaErro(res, 422, "DECISAO_INVALIDA", resultado.motivo ?? "falha desconhecida");
  }
  const resp = { ok: true, data: resultado.dados satisfies SolicitacaoCompra };
  return res.json(resp);
});
