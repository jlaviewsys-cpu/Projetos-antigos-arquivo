// api/src/lgpd/persistencia.ts — Persistência da anonimização/exclusão lógica (R30).
import type { EntidadeAnonimizavel, SolicitacaoAnonimizacao } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { validarSolicitacaoAnonimizacao } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoAnonimizacao<T> {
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

const VALOR_ANONIMIZADO = "[ANONIMIZADO LGPD]";

interface AnonimizacaoRow {
  id: string;
  entidade: EntidadeAnonimizavel;
  entidade_id: string;
  campos: string[];
  valores_anteriores: Record<string, string>;
  executado_em: string;
}
const COLUNAS_ANONIMIZACAO = "id, entidade, entidade_id, campos, valores_anteriores, executado_em";

function paraSolicitacao(row: AnonimizacaoRow): SolicitacaoAnonimizacao {
  return {
    id: row.id,
    entidade: row.entidade,
    entidadeId: row.entidade_id,
    campos: row.campos,
    valoresAnteriores: row.valores_anteriores,
    executadoEm: row.executado_em,
  };
}

/** Anonimiza os campos indicados de um registro real — grava antes/depois para auditoria. */
export async function anonimizarRegistro(
  entidade: string,
  entidadeId: string,
  campos: string[]
): Promise<ResultadoAnonimizacao<SolicitacaoAnonimizacao>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const validacao = validarSolicitacaoAnonimizacao(entidade, entidadeId, campos);
  if (!validacao.valido) return { persistido: false, motivo: validacao.motivo };

  const entidadeTipada = entidade as EntidadeAnonimizavel;

  const { data: registroAtual, error: erroLeitura } = await ctx.client
    .from(entidadeTipada)
    .select(campos.join(", "))
    .eq("tenant_id", ctx.tenantId)
    .eq("id", entidadeId)
    .maybeSingle();
  if (erroLeitura) return { persistido: false, motivo: erroLeitura.message };
  if (!registroAtual) return { persistido: false, motivo: `Registro não encontrado em "${entidade}".` };

  const valoresAnteriores = registroAtual as unknown as Record<string, string>;
  const atualizacao: Record<string, string> = {};
  for (const campo of campos) atualizacao[campo] = VALOR_ANONIMIZADO;

  const { error: erroUpdate } = await ctx.client.from(entidadeTipada).update(atualizacao).eq("tenant_id", ctx.tenantId).eq("id", entidadeId);
  if (erroUpdate) return { persistido: false, motivo: `Falha ao anonimizar: ${erroUpdate.message}` };

  const { data: row, error: erroLog } = await ctx.client
    .from("anonimizacao_lgpd")
    .insert({ tenant_id: ctx.tenantId, entidade: entidadeTipada, entidade_id: entidadeId, campos, valores_anteriores: valoresAnteriores })
    .select(COLUNAS_ANONIMIZACAO)
    .single();
  if (erroLog || !row) return { persistido: false, motivo: `Falha ao gravar log de anonimização: ${erroLog?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: `lgpd:${entidade}`,
    entidadeId: entidadeId,
    antes: valoresAnteriores,
    depois: atualizacao,
  });

  return { persistido: true, dados: paraSolicitacao(row as AnonimizacaoRow) };
}

/** Lista as execuções de anonimização — relatório de auditoria exigido pelo R30. */
export async function listarAnonimizacoes(): Promise<ResultadoAnonimizacao<SolicitacaoAnonimizacao[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client.from("anonimizacao_lgpd").select(COLUNAS_ANONIMIZACAO).eq("tenant_id", ctx.tenantId).order("executado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  return { persistido: true, dados: (data as AnonimizacaoRow[]).map(paraSolicitacao) };
}
