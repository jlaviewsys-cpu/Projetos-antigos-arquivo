// POST /api/folha/calcular — R01/R05: recebe empregado + ponto (marcações) + regras
// opcionais de CCT/ACT, apura o ponto (tratando erros), calcula o holerite e devolve
// cada verba explicada. Tudo funciona com dado arbitrário (cláusula 5.5) — nada hardcoded.
import { Router, type Request, type Response } from "express";
import { z } from "zod";
import type {
  AlteracaoSalarial,
  ApiResponse,
  Ausencia,
  AvisoFerias,
  CertidaoTempoServico,
  EventoAcumuloProvisao,
  HistoricoSalarial,
  ImpactoBeneficio,
  IndicadoresProvisao,
  ProgramacaoFerias,
  SaldoProvisaoEmpregado,
  TipoAusencia,
} from "@gestao/types";
import {
  acumularProvisao,
  alterarSalario,
  apurarPonto,
  calcularHolerite,
  calcularImpactoBeneficioDoMes,
  comRegras,
  consultarSalarioVigente,
  criarAusencia,
  emitirCertidaoTempoServico,
  ErroFolha,
  listarCertidoesTempoServico,
  listarHistoricoSalarial,
  listarProgramacoesFerias,
  listarSaldosProvisao,
  persistirHolerite,
  programarFerias,
  traduzirErroFolha,
  type Holerite,
} from "../folha/index.js";

export const rotaFolha = Router();

/** Resposta da rota: o holerite calculado + o status da persistência (best-effort). */
type RespostaCalculo = Holerite & { persistido: boolean; avisoPersistencia?: string };

const empregadoSchema = z.object({
  matricula: z.string().min(1),
  nome: z.string().min(1),
  salarioBase: z.number().positive(),
  regime: z.enum(["CLT", "ESTATUTARIO"]),
  dependentes: z.number().int().min(0).default(0),
});

const corpoSchema = z.object({
  empregado: empregadoSchema,
  competencia: z.string().regex(/^\d{4}-\d{2}$/, "competência deve ser AAAA-MM"),
  ponto: z.string().default(""), // conteúdo do arquivo de marcações
  regras: z.record(z.any()).optional(), // parametrização parcial de CCT/ACT (R01)
});

rotaFolha.post("/calcular", async (req: Request, res: Response) => {
  const parsed = corpoSchema.safeParse(req.body);
  if (!parsed.success) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "ENTRADA_INVALIDA", mensagem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
    };
    return res.status(400).json(resp);
  }

  const { empregado, competencia, ponto, regras } = parsed.data;
  try {
    const regrasFinais = comRegras(regras as never);
    const apuracao = apurarPonto(ponto, regrasFinais);
    const holerite = calcularHolerite(empregado, competencia, apuracao, regrasFinais);

    // Persistência é best-effort: o holerite calculado sempre volta ao usuário, mesmo
    // que o Supabase esteja fora do ar ou sem .env.local configurado (dev local).
    const persistencia = await persistirHolerite(holerite);

    const resp: ApiResponse<RespostaCalculo> = {
      ok: true,
      data: { ...holerite, persistido: persistencia.persistido, avisoPersistencia: persistencia.motivo },
    };
    return res.json(resp);
  } catch (e) {
    const mensagem = e instanceof ErroFolha ? e.message : "Falha ao calcular a folha.";
    const resp: ApiResponse<never> = { ok: false, error: { codigo: "ERRO_FOLHA", mensagem } };
    return res.status(422).json(resp);
  }
});

// R08 — alteração salarial retroativa + versionamento. Isolado do /calcular
// acima: não altera empregado.salario_base fora da RPC atômica abaixo.
const alteracaoSalarialSchema = z.object({
  salarioNovo: z.number().positive(),
  competenciaVigencia: z.string().regex(/^\d{4}-\d{2}$/, "competência de vigência deve ser AAAA-MM"),
  motivo: z.string().min(1),
});

rotaFolha.post("/empregados/:matricula/salario", async (req: Request, res: Response) => {
  const parsed = alteracaoSalarialSchema.safeParse(req.body);
  if (!parsed.success) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "ENTRADA_INVALIDA", mensagem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
    };
    return res.status(400).json(resp);
  }

  const resultado = await alterarSalario({ matricula: req.params.matricula, ...parsed.data });
  if (!resultado.persistido || !resultado.dados) {
    const { codigo, mensagem } = traduzirErroFolha(resultado.motivo ?? "falha desconhecida");
    const status = codigo === "ERRO_FOLHA" ? 503 : 422; // 503 = infra indisponível; 422 = regra de negócio
    const resp: ApiResponse<never> = { ok: false, error: { codigo, mensagem } };
    return res.status(status).json(resp);
  }

  const resp: ApiResponse<AlteracaoSalarial> = { ok: true, data: resultado.dados };
  return res.status(201).json(resp);
});

rotaFolha.get("/empregados/:matricula/historico-salarial", async (req: Request, res: Response) => {
  const resultado = await listarHistoricoSalarial(req.params.matricula);
  const resp: ApiResponse<HistoricoSalarial[]> = { ok: true, data: resultado.dados ?? [] };
  return res.json(resp);
});

const consultaSalarioVigenteSchema = z.object({ competencia: z.string().regex(/^\d{4}-\d{2}$/, "competência deve ser AAAA-MM") });

rotaFolha.get("/empregados/:matricula/salario-vigente", async (req: Request, res: Response) => {
  const parsed = consultaSalarioVigenteSchema.safeParse(req.query);
  if (!parsed.success) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "ENTRADA_INVALIDA", mensagem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
    };
    return res.status(400).json(resp);
  }

  const resultado = await consultarSalarioVigente(req.params.matricula, parsed.data.competencia);
  if (!resultado.persistido || !resultado.dados) {
    const resp: ApiResponse<never> = { ok: false, error: { codigo: "PERSISTENCIA_INDISPONIVEL", mensagem: resultado.motivo ?? "falha desconhecida" } };
    return res.status(503).json(resp);
  }

  const resp: ApiResponse<{ salario: number }> = { ok: true, data: resultado.dados };
  return res.json(resp);
});

// R07 — férias + provisões financeiras. Isolado do /calcular acima: só lê
// empregado, grava nas tabelas novas via RPCs atômicas (0010).
const acumuloSchema = z.object({ competencia: z.string().regex(/^\d{4}-\d{2}$/, "competência deve ser AAAA-MM") });

rotaFolha.post("/empregados/:matricula/provisao-ferias/acumular", async (req: Request, res: Response) => {
  const parsed = acumuloSchema.safeParse(req.body);
  if (!parsed.success) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "ENTRADA_INVALIDA", mensagem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
    };
    return res.status(400).json(resp);
  }

  const resultado = await acumularProvisao(req.params.matricula, parsed.data.competencia);
  if (!resultado.persistido || !resultado.dados) {
    const { codigo, mensagem } = traduzirErroFolha(resultado.motivo ?? "falha desconhecida");
    const status = codigo === "ERRO_FOLHA" ? 503 : 422;
    const resp: ApiResponse<never> = { ok: false, error: { codigo, mensagem } };
    return res.status(status).json(resp);
  }

  const resp: ApiResponse<EventoAcumuloProvisao> = { ok: true, data: resultado.dados };
  return res.status(201).json(resp);
});

const feriasSchema = z.object({
  dataInicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data de início deve ser AAAA-MM-DD"),
  dias: z.number().int().min(1).max(30),
});

rotaFolha.post("/empregados/:matricula/ferias", async (req: Request, res: Response) => {
  const parsed = feriasSchema.safeParse(req.body);
  if (!parsed.success) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "ENTRADA_INVALIDA", mensagem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
    };
    return res.status(400).json(resp);
  }

  const resultado = await programarFerias(req.params.matricula, parsed.data.dataInicio, parsed.data.dias);
  if (!resultado.persistido || !resultado.dados) {
    const { codigo, mensagem } = traduzirErroFolha(resultado.motivo ?? "falha desconhecida");
    const status = codigo === "ERRO_FOLHA" ? 503 : 422; // 422 cobre SALDO_PROVISAO_INSUFICIENTE/DIAS_INVALIDOS — o bloqueio real
    const resp: ApiResponse<never> = { ok: false, error: { codigo, mensagem } };
    return res.status(status).json(resp);
  }

  const resp: ApiResponse<AvisoFerias> = { ok: true, data: resultado.dados };
  return res.status(201).json(resp);
});

rotaFolha.get("/ferias/escala", async (_req: Request, res: Response) => {
  const resultado = await listarProgramacoesFerias();
  const resp: ApiResponse<ProgramacaoFerias[]> = { ok: true, data: resultado.dados ?? [] };
  return res.json(resp);
});

rotaFolha.get("/ferias/provisoes", async (_req: Request, res: Response) => {
  const resultado = await listarSaldosProvisao();
  const dados = resultado.dados ?? { indicadores: { totalProvisionado: 0, quantidadeEmpregados: 0 }, saldos: [] };
  const resp: ApiResponse<{ indicadores: IndicadoresProvisao; saldos: SaldoProvisaoEmpregado[] }> = { ok: true, data: dados };
  return res.json(resp);
});

// R11 — ausências e impacto no cálculo de benefícios. Registro simples
// (sem RPC); a regra do benefício é parametrizável via query string na
// consulta abaixo — mesmo espírito de comRegras (R01).
const ausenciaSchema = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data deve ser AAAA-MM-DD"),
  tipo: z.enum(["INJUSTIFICADA", "JUSTIFICADA", "ATESTADO"]),
  dias: z.number().int().min(1),
});

rotaFolha.post("/empregados/:matricula/ausencias", async (req: Request, res: Response) => {
  const parsed = ausenciaSchema.safeParse(req.body);
  if (!parsed.success) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "ENTRADA_INVALIDA", mensagem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
    };
    return res.status(400).json(resp);
  }

  const resultado = await criarAusencia({ matricula: req.params.matricula, ...parsed.data });
  if (!resultado.persistido || !resultado.dados) {
    const resp: ApiResponse<never> = { ok: false, error: { codigo: "PERSISTENCIA_INDISPONIVEL", mensagem: resultado.motivo ?? "falha desconhecida" } };
    return res.status(503).json(resp);
  }

  const resp: ApiResponse<Ausencia> = { ok: true, data: resultado.dados };
  return res.status(201).json(resp);
});

const tiposAusenciaValidos: TipoAusencia[] = ["INJUSTIFICADA", "JUSTIFICADA", "ATESTADO"];
const beneficioQuerySchema = z.object({
  competencia: z.string().regex(/^\d{4}-\d{2}$/, "competência deve ser AAAA-MM"),
  valorBeneficioMensal: z.coerce.number().positive().optional(),
  diasUteisMes: z.coerce.number().int().positive().optional(),
  tiposQueReduzem: z
    .string()
    .optional()
    .transform((v) => v?.split(",").map((t) => t.trim()).filter((t): t is TipoAusencia => tiposAusenciaValidos.includes(t as TipoAusencia))),
});

rotaFolha.get("/empregados/:matricula/beneficio", async (req: Request, res: Response) => {
  const parsed = beneficioQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "ENTRADA_INVALIDA", mensagem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
    };
    return res.status(400).json(resp);
  }

  const { competencia, ...regraParcial } = parsed.data;
  const resultado = await calcularImpactoBeneficioDoMes(req.params.matricula, competencia, regraParcial);
  if (!resultado.persistido || !resultado.dados) {
    const resp: ApiResponse<never> = { ok: false, error: { codigo: "PERSISTENCIA_INDISPONIVEL", mensagem: resultado.motivo ?? "falha desconhecida" } };
    return res.status(503).json(resp);
  }

  const resp: ApiResponse<ImpactoBeneficio> = { ok: true, data: resultado.dados };
  return res.json(resp);
});

// R02 — Certidão de tempo de serviço, integrada ao módulo de frequência
// (ausência, R11): dias INJUSTIFICADA no período não contam para o tempo
// de serviço. A data de referência e admissão são fornecidas na hora
// (cláusula 5.5) — nada pré-carregado.
const certidaoSchema = z
  .object({
    dataAdmissao: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data de admissão deve ser AAAA-MM-DD"),
    dataReferencia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "data de referência deve ser AAAA-MM-DD"),
  })
  .refine((v) => v.dataReferencia >= v.dataAdmissao, {
    message: "data de referência não pode ser anterior à data de admissão",
    path: ["dataReferencia"],
  });

rotaFolha.post("/empregados/:matricula/certidao-tempo-servico", async (req: Request, res: Response) => {
  const parsed = certidaoSchema.safeParse(req.body);
  if (!parsed.success) {
    const resp: ApiResponse<never> = {
      ok: false,
      error: { codigo: "ENTRADA_INVALIDA", mensagem: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") },
    };
    return res.status(400).json(resp);
  }

  const resultado = await emitirCertidaoTempoServico(req.params.matricula, parsed.data.dataAdmissao, parsed.data.dataReferencia);
  if (!resultado.persistido || !resultado.dados) {
    const resp: ApiResponse<never> = { ok: false, error: { codigo: "PERSISTENCIA_INDISPONIVEL", mensagem: resultado.motivo ?? "falha desconhecida" } };
    return res.status(503).json(resp);
  }

  const resp: ApiResponse<CertidaoTempoServico> = { ok: true, data: resultado.dados };
  return res.status(201).json(resp);
});

rotaFolha.get("/certidoes-tempo-servico", async (_req: Request, res: Response) => {
  const resultado = await listarCertidoesTempoServico();
  const resp: ApiResponse<CertidaoTempoServico[]> = { ok: true, data: resultado.dados ?? [] };
  return res.json(resp);
});
