// api/src/grc/persistencia.ts — Persistência do GRC (R52): portal do fornecedor (R21) +
// trilha de auditoria transversal (R34, sobre o audit_log já gravado por todo módulo).
import type { DocumentoFornecedor, EventoAuditoria, Fornecedor, TipoDocumentoFornecedor } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { avaliarHabilitacaoFornecedor } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoGrc<T> {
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

interface FornecedorRow {
  id: string;
  nome: string;
  cnpj: string;
  status: Fornecedor["status"];
  criado_em: string;
}
const COLUNAS_FORNECEDOR = "id, nome, cnpj, status, criado_em";

interface DocumentoRow {
  id: string;
  fornecedor_id: string;
  tipo: TipoDocumentoFornecedor;
  referencia: string;
  data_validade: string | null;
  enviado_em: string;
}
const COLUNAS_DOCUMENTO = "id, fornecedor_id, tipo, referencia, data_validade, enviado_em";
const paraDocumento = (r: DocumentoRow): DocumentoFornecedor => ({ id: r.id, tipo: r.tipo, referencia: r.referencia, dataValidade: r.data_validade, enviadoEm: r.enviado_em });

async function buscarDocumentos(client: NonNullable<ReturnType<typeof supabaseAdmin>>, tenantId: string, fornecedorId: string): Promise<DocumentoFornecedor[]> {
  const { data } = await client.from("documento_fornecedor").select(COLUNAS_DOCUMENTO).eq("tenant_id", tenantId).eq("fornecedor_id", fornecedorId).order("enviado_em", { ascending: false });
  return ((data as DocumentoRow[] | null) ?? []).map(paraDocumento);
}

/** Cadastra um fornecedor — nasce PENDENTE (sem documentos ainda). */
export async function cadastrarFornecedor(nome: string, cnpj: string): Promise<ResultadoGrc<Fornecedor>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: row, error } = await ctx.client
    .from("fornecedor")
    .insert({ tenant_id: ctx.tenantId, nome, cnpj, status: "PENDENTE" })
    .select(COLUNAS_FORNECEDOR)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar fornecedor: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "fornecedor",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  const f = row as FornecedorRow;
  return { persistido: true, dados: { id: f.id, nome: f.nome, cnpj: f.cnpj, status: f.status, documentos: [], criadoEm: f.criado_em } };
}

/** Lista os fornecedores do tenant com seus documentos. */
export async function listarFornecedores(): Promise<ResultadoGrc<Fornecedor[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client.from("fornecedor").select(COLUNAS_FORNECEDOR).eq("tenant_id", ctx.tenantId).order("nome");
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const lista: Fornecedor[] = [];
  for (const row of data as FornecedorRow[]) {
    const documentos = await buscarDocumentos(ctx.client, ctx.tenantId, row.id);
    lista.push({ id: row.id, nome: row.nome, cnpj: row.cnpj, status: row.status, documentos, criadoEm: row.criado_em });
  }
  return { persistido: true, dados: lista };
}

/**
 * Envia um documento do fornecedor e recalcula a habilitação (avaliarHabilitacaoFornecedor,
 * motor.ts) a partir de TODOS os documentos já enviados + o novo, contra a data de hoje.
 */
export async function enviarDocumento(
  fornecedorId: string,
  tipo: TipoDocumentoFornecedor,
  referencia: string,
  dataValidade: string | null
): Promise<ResultadoGrc<Fornecedor>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  if (tipo === "CND" && !dataValidade) {
    return { persistido: false, motivo: "Documento CND exige data de validade." };
  }

  const { data: fornRow, error: erroForn } = await ctx.client
    .from("fornecedor")
    .select(COLUNAS_FORNECEDOR)
    .eq("tenant_id", ctx.tenantId)
    .eq("id", fornecedorId)
    .maybeSingle();
  if (erroForn) return { persistido: false, motivo: erroForn.message };
  if (!fornRow) return { persistido: false, motivo: "Fornecedor não encontrado." };

  const { data: docRow, error: erroDoc } = await ctx.client
    .from("documento_fornecedor")
    .insert({ tenant_id: ctx.tenantId, fornecedor_id: fornecedorId, tipo, referencia, data_validade: dataValidade })
    .select(COLUNAS_DOCUMENTO)
    .single();
  if (erroDoc || !docRow) return { persistido: false, motivo: `Falha ao gravar documento: ${erroDoc?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "documento_fornecedor",
    entidadeId: docRow.id,
    depois: docRow as unknown as Record<string, unknown>,
  });

  const documentos = await buscarDocumentos(ctx.client, ctx.tenantId, fornecedorId);
  const hojeISO = new Date().toISOString().slice(0, 10);
  const avaliacao = avaliarHabilitacaoFornecedor(documentos.map((d) => ({ tipo: d.tipo, dataValidade: d.dataValidade })), hojeISO);

  const { data: fornAtualizado, error: erroUpdate } = await ctx.client
    .from("fornecedor")
    .update({ status: avaliacao.status })
    .eq("tenant_id", ctx.tenantId)
    .eq("id", fornecedorId)
    .select(COLUNAS_FORNECEDOR)
    .single();
  if (erroUpdate || !fornAtualizado) return { persistido: false, motivo: `Falha ao atualizar status do fornecedor: ${erroUpdate?.message ?? "sem retorno"}` };

  if (fornAtualizado.status !== (fornRow as FornecedorRow).status) {
    await gravarAuditoria(ctx.client, {
      tenantId: ctx.tenantId,
      acao: "UPDATE",
      entidade: "fornecedor",
      entidadeId: fornecedorId,
      antes: { status: (fornRow as FornecedorRow).status },
      depois: { status: fornAtualizado.status, motivo: avaliacao.motivo },
    });
  }

  const f = fornAtualizado as FornecedorRow;
  return { persistido: true, dados: { id: f.id, nome: f.nome, cnpj: f.cnpj, status: f.status, documentos, criadoEm: f.criado_em } };
}

interface AuditLogRow {
  id: number;
  ator_id: string | null;
  acao: string;
  entidade: string;
  entidade_id: string | null;
  antes: unknown;
  depois: unknown;
  ocorrido_em: string;
}
const COLUNAS_AUDITORIA = "id, ator_id, acao, entidade, entidade_id, antes, depois, ocorrido_em";

/** Consulta a trilha de auditoria (R34) — audit_log já é gravado por todo módulo desde a fundação. */
export async function listarTrilhaAuditoria(entidade?: string, entidadeId?: string): Promise<ResultadoGrc<EventoAuditoria[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  let query = ctx.client.from("audit_log").select(COLUNAS_AUDITORIA).eq("tenant_id", ctx.tenantId);
  if (entidade) query = query.eq("entidade", entidade);
  if (entidadeId) query = query.eq("entidade_id", entidadeId);
  const { data, error } = await query.order("ocorrido_em", { ascending: false }).limit(200);
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const eventos: EventoAuditoria[] = (data as AuditLogRow[]).map((r) => ({
    id: r.id,
    atorId: r.ator_id,
    acao: r.acao,
    entidade: r.entidade,
    entidadeId: r.entidade_id,
    antes: r.antes,
    depois: r.depois,
    ocorridoEm: r.ocorrido_em,
  }));
  return { persistido: true, dados: eventos };
}
