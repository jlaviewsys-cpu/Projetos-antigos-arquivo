// api/src/formulario/persistencia.ts — Persistência do form builder genérico (R39).
import type { CampoFormulario, FormularioPublicado, RespostaFormulario } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { validarFormulario, validarResposta } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoFormulario<T> {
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

interface FormularioRow {
  id: string;
  titulo: string;
  descricao: string;
  campos: CampoFormulario[];
  criado_em: string;
}
const COLUNAS_FORMULARIO = "id, titulo, descricao, campos, criado_em";

function paraFormulario(row: FormularioRow): FormularioPublicado {
  return { id: row.id, titulo: row.titulo, descricao: row.descricao, campos: row.campos, criadoEm: row.criado_em };
}

/** Cria e publica um formulário — fica disponível para resposta imediatamente. */
export async function criarFormulario(titulo: string, descricao: string, campos: CampoFormulario[]): Promise<ResultadoFormulario<FormularioPublicado>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const validacao = validarFormulario(titulo, campos);
  if (!validacao.valido) return { persistido: false, motivo: validacao.motivo };

  const { data: row, error } = await ctx.client
    .from("formulario")
    .insert({ tenant_id: ctx.tenantId, titulo: titulo.trim(), descricao: descricao.trim(), campos })
    .select(COLUNAS_FORMULARIO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao publicar formulário: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "formulario",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraFormulario(row as FormularioRow) };
}

export async function listarFormularios(): Promise<ResultadoFormulario<FormularioPublicado[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client.from("formulario").select(COLUNAS_FORMULARIO).eq("tenant_id", ctx.tenantId).order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  return { persistido: true, dados: (data as FormularioRow[]).map(paraFormulario) };
}

interface RespostaRow {
  id: string;
  formulario_id: string;
  respostas: Record<string, string>;
  criado_em: string;
}
const COLUNAS_RESPOSTA = "id, formulario_id, respostas, criado_em";

/** Envia uma resposta de teste ao formulário publicado — validada contra a definição real dos campos. */
export async function responderFormulario(formularioId: string, respostas: Record<string, string>): Promise<ResultadoFormulario<RespostaFormulario>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: formularioRow, error: erroFormulario } = await ctx.client
    .from("formulario")
    .select(COLUNAS_FORMULARIO)
    .eq("tenant_id", ctx.tenantId)
    .eq("id", formularioId)
    .maybeSingle();
  if (erroFormulario) return { persistido: false, motivo: erroFormulario.message };
  if (!formularioRow) return { persistido: false, motivo: "Formulário não encontrado." };

  const validacao = validarResposta((formularioRow as FormularioRow).campos, respostas);
  if (!validacao.valido) return { persistido: false, motivo: validacao.motivo };

  const { data: row, error } = await ctx.client
    .from("formulario_resposta")
    .insert({ tenant_id: ctx.tenantId, formulario_id: formularioId, respostas })
    .select(COLUNAS_RESPOSTA)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar resposta: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "formulario_resposta",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return {
    persistido: true,
    dados: { id: row.id, formularioId: row.formulario_id, respostas: row.respostas, criadoEm: row.criado_em },
  };
}

export async function listarRespostas(formularioId: string): Promise<ResultadoFormulario<RespostaFormulario[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client
    .from("formulario_resposta")
    .select(COLUNAS_RESPOSTA)
    .eq("tenant_id", ctx.tenantId)
    .eq("formulario_id", formularioId)
    .order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const rows = data as RespostaRow[];
  return { persistido: true, dados: rows.map((r) => ({ id: r.id, formularioId: r.formulario_id, respostas: r.respostas, criadoEm: r.criado_em })) };
}
