// apps/api/src/routes/r22.ts — R22: liquidação integrada (empenho + contábil + patrimônio).
// Setup (empenhos/notas) é best-effort, como as outras verticais. A liquidação em si NÃO é
// best-effort: ou os três efeitos foram gravados atomicamente (RPC liquidar_nota_fiscal), ou
// nada foi — o motivo do rollback (ex.: saldo insuficiente) vira erro 422 explicável.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type {
  ApiResponse,
  BemPatrimonial,
  Empenho,
  IndicadoresR25,
  LiquidacaoResumo,
  NotaFiscal,
  ResultadoConferencia,
  ResultadoLiquidacao,
} from "@gestao/types";
import {
  criarEmpenho,
  criarNotaFiscal,
  liquidar,
  listarEmpenhos,
  listarLiquidacoes,
  listarNotasFiscais,
  listarPatrimonio,
  listarRecebimentos,
  recebimentoBloqueiaLiquidacao,
  registrarRecebimento,
  traduzirErroRpc,
} from "../r22/index.js";

export const rotaR22 = Router();

const empenhoSchema = z.object({
  numero: z.string().min(1),
  fornecedor: z.string().min(1),
  descricao: z.string().min(1),
  quantidade: z.number().positive(),
  valorEmpenhado: z.number().positive(),
});

rotaR22.post("/empenhos", async (req: Request, res: Response) => {
  const parsed = empenhoSchema.safeParse(req.body);
  if (!parsed.success) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "ENTRADA_INVALIDA", mensagem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
    };
    return res.status(400).json(resp);
  }
  const resultado = await criarEmpenho(parsed.data);
  if (!resultado.persistido || !resultado.dados) {
    const resp: ApiResponse<never> = { ok: false, error: { codigo: "PERSISTENCIA_INDISPONIVEL", mensagem: resultado.motivo ?? "falha desconhecida" } };
    return res.status(503).json(resp);
  }
  const resp: ApiResponse<Empenho> = { ok: true, data: resultado.dados };
  return res.status(201).json(resp);
});

rotaR22.get("/empenhos", async (_req: Request, res: Response) => {
  const resultado = await listarEmpenhos();
  const resp: ApiResponse<Empenho[]> = { ok: true, data: resultado.dados ?? [] };
  return res.json(resp);
});

const notaFiscalSchema = z.object({
  numero: z.string().min(1),
  fornecedor: z.string().min(1),
  descricaoBem: z.string().min(1),
  quantidade: z.number().positive(),
  valor: z.number().positive(),
  empenhoId: z.string().uuid(),
});

rotaR22.post("/notas", async (req: Request, res: Response) => {
  const parsed = notaFiscalSchema.safeParse(req.body);
  if (!parsed.success) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "ENTRADA_INVALIDA", mensagem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
    };
    return res.status(400).json(resp);
  }
  const resultado = await criarNotaFiscal(parsed.data);
  if (!resultado.persistido || !resultado.dados) {
    const resp: ApiResponse<never> = { ok: false, error: { codigo: "PERSISTENCIA_INDISPONIVEL", mensagem: resultado.motivo ?? "falha desconhecida" } };
    return res.status(503).json(resp);
  }
  const resp: ApiResponse<NotaFiscal> = { ok: true, data: resultado.dados };
  return res.status(201).json(resp);
});

rotaR22.get("/notas", async (req: Request, res: Response) => {
  const apenasPendentes = req.query.pendentes === "true";
  const resultado = await listarNotasFiscais(apenasPendentes);
  const resp: ApiResponse<NotaFiscal[]> = { ok: true, data: resultado.dados ?? [] };
  return res.json(resp);
});

rotaR22.get("/patrimonio", async (_req: Request, res: Response) => {
  const resultado = await listarPatrimonio();
  const resp: ApiResponse<BemPatrimonial[]> = { ok: true, data: resultado.dados ?? [] };
  return res.json(resp);
});

// R25 — dashboard com drill-down: indicadores macro + a lista de liquidações
// já com NF, empenho, lançamento contábil e bem juntos (evita recalcular no
// cliente a cada clique, ver docs do requisito em ISSUES-POC.md).
rotaR22.get("/liquidacoes", async (_req: Request, res: Response) => {
  const resultado = await listarLiquidacoes();
  const dados = resultado.dados ?? { indicadores: { totalLiquidado: 0, quantidadeLiquidacoes: 0, totalPatrimonial: 0, quantidadeBens: 0 }, liquidacoes: [] };
  const resp: ApiResponse<{ indicadores: IndicadoresR25; liquidacoes: LiquidacaoResumo[] }> = { ok: true, data: dados };
  return res.json(resp);
});

// R20 — conferência fiscal (triplo check pedido × nota × recebimento). Bloqueio
// do fluxo em /liquidar é feito abaixo, checando recebimentoBloqueiaLiquidacao
// ANTES de chamar a RPC — sem alterar a função liquidar_nota_fiscal (crítica,
// já validada). Ver docs do requisito em ISSUES-POC.md.
const recebimentoSchema = z.object({
  notaFiscalId: z.string().uuid(),
  quantidadeRecebida: z.number().positive(),
  valorRecebido: z.number().positive(),
});

rotaR22.post("/recebimentos", async (req: Request, res: Response) => {
  const parsed = recebimentoSchema.safeParse(req.body);
  if (!parsed.success) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "ENTRADA_INVALIDA", mensagem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
    };
    return res.status(400).json(resp);
  }
  const resultado = await registrarRecebimento(parsed.data);
  if (!resultado.persistido || !resultado.dados) {
    const resp: ApiResponse<never> = { ok: false, error: { codigo: "PERSISTENCIA_INDISPONIVEL", mensagem: resultado.motivo ?? "falha desconhecida" } };
    return res.status(503).json(resp);
  }
  const resp: ApiResponse<ResultadoConferencia> = { ok: true, data: resultado.dados };
  return res.status(201).json(resp);
});

rotaR22.get("/recebimentos", async (_req: Request, res: Response) => {
  const resultado = await listarRecebimentos();
  const resp: ApiResponse<ResultadoConferencia[]> = { ok: true, data: resultado.dados ?? [] };
  return res.json(resp);
});

const liquidarSchema = z.object({ notaFiscalId: z.string().uuid() });

rotaR22.post("/liquidar", async (req: Request, res: Response) => {
  const parsed = liquidarSchema.safeParse(req.body);
  if (!parsed.success) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "ENTRADA_INVALIDA", mensagem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
    };
    return res.status(400).json(resp);
  }

  if (await recebimentoBloqueiaLiquidacao(parsed.data.notaFiscalId)) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: {
        codigo: "CONFERENCIA_DIVERGENTE",
        mensagem: "Recebimento divergente da nota fiscal/pedido — liquidação bloqueada até resolver a conferência fiscal (R20).",
      },
    };
    return res.status(422).json(resp);
  }

  const resultado = await liquidar(parsed.data.notaFiscalId);
  if (!resultado.persistido || !resultado.dados) {
    const { codigo, mensagem } = traduzirErroRpc(resultado.motivo ?? "falha desconhecida");
    const status = codigo === "ERRO_LIQUIDACAO" ? 503 : 422; // 503 = infra indisponível; 422 = regra de negócio (rollback)
    const resp: ApiResponse<never> = { ok: false, error: { codigo, mensagem } };
    return res.status(status).json(resp);
  }

  const resp: ApiResponse<ResultadoLiquidacao> = { ok: true, data: resultado.dados };
  return res.status(200).json(resp);
});
