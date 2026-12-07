// api/src/integracoes/persistencia.ts — Persistência do motor de integrações plugável (R51).
// dispatchExecucao é o ponto de extensão: adicionar um novo tipo de conector significa
// adicionar um novo case aqui (e em validarConfiguracao, motor.ts) — a rota, a tela e as
// tabelas continuam as mesmas para qualquer tipo.
import type { ConectorDefinicao, ExecucaoConector, StatusExecucaoConector, TipoConector } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { decidirExecucaoSimulada, validarConfiguracao } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoIntegracao<T> {
  persistido: boolean;
  motivo?: string;
  dados?: T;
}

async function comTenant(): Promise<
  { ok: true; client: NonNullable<ReturnType<typeof supabaseAdmin>>; tenantId: string } | { ok: false; motivo: string }
> {
  const client = supabaseAdmin();
  if (!client) return { ok: false, motivo: "Supabase não configurado (ver apps/api/.env.example)." };
  const tenantId = await tenantUnicoId(client);
  if (!tenantId) {
    return { ok: false, motivo: "Nenhum tenant cadastrado — rode 0001_fundacao.sql e crie um tenant antes de persistir." };
  }
  return { ok: true, client, tenantId };
}

interface ConectorRow {
  id: string;
  nome: string;
  tipo: TipoConector;
  configuracao: Record<string, unknown>;
  criado_em: string;
}
const COLUNAS_CONECTOR = "id, nome, tipo, configuracao, criado_em";
const paraConector = (r: ConectorRow): ConectorDefinicao => ({ id: r.id, nome: r.nome, tipo: r.tipo, configuracao: r.configuracao, criadoEm: r.criado_em });

interface ExecucaoRow {
  id: string;
  conector_id: string;
  payload_enviado: Record<string, unknown>;
  status: StatusExecucaoConector;
  resposta: string;
  executado_em: string;
}
const COLUNAS_EXECUCAO = "id, conector_id, payload_enviado, status, resposta, executado_em";

function paraExecucao(row: ExecucaoRow, conectoresPorId: Map<string, ConectorRow>): ExecucaoConector {
  const c = conectoresPorId.get(row.conector_id);
  return {
    id: row.id,
    conector: c ? { id: c.id, nome: c.nome, tipo: c.tipo } : { id: row.conector_id, nome: "Conector não encontrado", tipo: "SIMULADO" },
    payloadEnviado: row.payload_enviado,
    status: row.status,
    resposta: row.resposta,
    executadoEm: row.executado_em,
  };
}

/** Cadastra um conector — a configuração é validada conforme o tipo antes de gravar. */
export async function criarConector(nome: string, tipo: TipoConector, configuracao: Record<string, unknown>): Promise<ResultadoIntegracao<ConectorDefinicao>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const validacao = validarConfiguracao(tipo, configuracao);
  if (!validacao.valido) return { persistido: false, motivo: validacao.motivo };

  const { data: row, error } = await ctx.client
    .from("conector_definicao")
    .insert({ tenant_id: ctx.tenantId, nome, tipo, configuracao })
    .select(COLUNAS_CONECTOR)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar conector: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "conector_definicao",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraConector(row as ConectorRow) };
}

/** Lista os conectores cadastrados do tenant. */
export async function listarConectores(): Promise<ResultadoIntegracao<ConectorDefinicao[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };
  const { data, error } = await ctx.client.from("conector_definicao").select(COLUNAS_CONECTOR).eq("tenant_id", ctx.tenantId).order("nome");
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data as ConectorRow[]).map(paraConector) };
}

/**
 * Ponto de extensão do motor: cada tipo de conector tem sua própria estratégia de execução,
 * mas todas devolvem o mesmo formato (status + resposta), então a rota/tela nunca precisam
 * saber qual driver rodou por baixo.
 */
async function dispatchExecucao(conector: ConectorRow, payload: Record<string, unknown>): Promise<{ status: StatusExecucaoConector; resposta: string }> {
  if (conector.tipo === "SIMULADO") {
    const taxaSucesso = conector.configuracao.taxaSucesso as number;
    const sucesso = decidirExecucaoSimulada(payload, taxaSucesso);
    return {
      status: sucesso ? "SUCESSO" : "FALHA",
      resposta: sucesso
        ? `Execução simulada com sucesso (taxa configurada: ${Math.round(taxaSucesso * 100)}%).`
        : `Execução simulada falhou (taxa configurada: ${Math.round(taxaSucesso * 100)}%) — payload caiu fora da faixa de sucesso.`,
    };
  }

  // HTTP_WEBHOOK — faz uma chamada real ao endpoint configurado pelo usuário.
  const url = conector.configuracao.url as string;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const resposta = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const corpo = await resposta.text();
    return {
      status: resposta.ok ? "SUCESSO" : "FALHA",
      resposta: `HTTP ${resposta.status} — ${corpo.slice(0, 500)}`,
    };
  } catch (erro) {
    return { status: "FALHA", resposta: `Falha ao chamar o webhook: ${erro instanceof Error ? erro.message : String(erro)}` };
  } finally {
    clearTimeout(timeout);
  }
}

/** Executa um conector com um payload arbitrário (cláusula 5.5) e persiste o resultado. */
export async function executarConector(conectorId: string, payload: Record<string, unknown>): Promise<ResultadoIntegracao<ExecucaoConector>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: conectorRow, error: erroConector } = await ctx.client
    .from("conector_definicao")
    .select(COLUNAS_CONECTOR)
    .eq("tenant_id", ctx.tenantId)
    .eq("id", conectorId)
    .maybeSingle();
  if (erroConector) return { persistido: false, motivo: erroConector.message };
  if (!conectorRow) return { persistido: false, motivo: "Conector não encontrado." };
  const conector = conectorRow as ConectorRow;

  const resultadoExecucao = await dispatchExecucao(conector, payload);

  const { data: row, error } = await ctx.client
    .from("conector_execucao")
    .insert({
      tenant_id: ctx.tenantId,
      conector_id: conector.id,
      payload_enviado: payload,
      status: resultadoExecucao.status,
      resposta: resultadoExecucao.resposta,
    })
    .select(COLUNAS_EXECUCAO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar execução: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "conector_execucao",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  const conectoresPorId = new Map([[conector.id, conector]]);
  return { persistido: true, dados: paraExecucao(row as ExecucaoRow, conectoresPorId) };
}

/** Lista as execuções do tenant, mais recentes primeiro, com o conector embutido. */
export async function listarExecucoes(): Promise<ResultadoIntegracao<ExecucaoConector[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client
    .from("conector_execucao")
    .select(COLUNAS_EXECUCAO)
    .eq("tenant_id", ctx.tenantId)
    .order("executado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const rows = data as ExecucaoRow[];
  const idsConectores = [...new Set(rows.map((r) => r.conector_id))];
  const conectoresPorId = new Map<string, ConectorRow>();
  if (idsConectores.length > 0) {
    const { data: conectores } = await ctx.client.from("conector_definicao").select(COLUNAS_CONECTOR).eq("tenant_id", ctx.tenantId).in("id", idsConectores);
    for (const c of (conectores as ConectorRow[] | null) ?? []) conectoresPorId.set(c.id, c);
  }

  return { persistido: true, dados: rows.map((r) => paraExecucao(r, conectoresPorId)) };
}
