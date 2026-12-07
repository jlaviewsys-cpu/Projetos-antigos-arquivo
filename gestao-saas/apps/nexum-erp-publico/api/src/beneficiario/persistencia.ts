// api/src/beneficiario/persistencia.ts — Persistência de beneficiário e reembolso (R12).
import type { Beneficiario, EmpregadoResumo, SolicitacaoReembolso, StatusReembolso, TipoBeneficiario } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { validarBeneficiario, validarSolicitacaoReembolso } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoBeneficiario<T> {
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

interface BeneficiarioRow {
  id: string;
  empregado_id: string;
  nome: string;
  cpf: string;
  tipo: TipoBeneficiario;
  criado_em: string;
}
const COLUNAS_BENEFICIARIO = "id, empregado_id, nome, cpf, tipo, criado_em";

function paraBeneficiario(row: BeneficiarioRow, empregado: EmpregadoResumo): Beneficiario {
  return { id: row.id, empregado, nome: row.nome, cpf: row.cpf, tipo: row.tipo, criadoEm: row.criado_em };
}

/** Cadastra um beneficiário vinculado a um empregado. */
export async function cadastrarBeneficiario(
  empregadoId: string,
  nome: string,
  cpf: string,
  tipo: string
): Promise<ResultadoBeneficiario<Beneficiario>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const validacao = validarBeneficiario(nome, cpf, tipo);
  if (!validacao.valido) return { persistido: false, motivo: validacao.motivo };

  const { data: empregadoRow, error: erroEmpregado } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).eq("id", empregadoId).maybeSingle();
  if (erroEmpregado) return { persistido: false, motivo: erroEmpregado.message };
  if (!empregadoRow) return { persistido: false, motivo: "Empregado não encontrado." };

  const { data: row, error } = await ctx.client
    .from("beneficiario")
    .insert({ tenant_id: ctx.tenantId, empregado_id: empregadoId, nome: nome.trim(), cpf, tipo })
    .select(COLUNAS_BENEFICIARIO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar beneficiário: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "beneficiario",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraBeneficiario(row as BeneficiarioRow, empregadoRow as EmpregadoResumo) };
}

/** Lista beneficiários do tenant, opcionalmente filtrados por empregado. */
export async function listarBeneficiarios(empregadoId?: string): Promise<ResultadoBeneficiario<Beneficiario[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  let query = ctx.client.from("beneficiario").select(COLUNAS_BENEFICIARIO).eq("tenant_id", ctx.tenantId);
  if (empregadoId) query = query.eq("empregado_id", empregadoId);
  const { data, error } = await query.order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const rows = data as BeneficiarioRow[];
  const idsEmpregados = [...new Set(rows.map((r) => r.empregado_id))];
  const empregadosPorId = new Map<string, EmpregadoResumo>();
  if (idsEmpregados.length > 0) {
    const { data: empregados } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).in("id", idsEmpregados);
    for (const e of (empregados as EmpregadoResumo[] | null) ?? []) empregadosPorId.set(e.id, e);
  }

  const lista: Beneficiario[] = [];
  for (const row of rows) {
    const empregado = empregadosPorId.get(row.empregado_id);
    if (empregado) lista.push(paraBeneficiario(row, empregado));
  }
  return { persistido: true, dados: lista };
}

interface ReembolsoRow {
  id: string;
  beneficiario_id: string;
  descricao: string;
  valor: number;
  documento_nome: string;
  documento_tipo: string;
  status: StatusReembolso;
  criado_em: string;
}
const COLUNAS_REEMBOLSO = "id, beneficiario_id, descricao, valor, documento_nome, documento_tipo, status, criado_em";

/** Envia uma solicitação de reembolso com documento anexado (base64). */
export async function enviarSolicitacaoReembolso(
  beneficiarioId: string,
  descricao: string,
  valor: number,
  documentoNome: string,
  documentoTipo: string,
  documentoBase64: string
): Promise<ResultadoBeneficiario<SolicitacaoReembolso>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const validacao = validarSolicitacaoReembolso(descricao, valor, documentoNome, documentoBase64);
  if (!validacao.valido) return { persistido: false, motivo: validacao.motivo };

  const { data: beneficiarioRow, error: erroBeneficiario } = await ctx.client.from("beneficiario").select("id, nome").eq("tenant_id", ctx.tenantId).eq("id", beneficiarioId).maybeSingle();
  if (erroBeneficiario) return { persistido: false, motivo: erroBeneficiario.message };
  if (!beneficiarioRow) return { persistido: false, motivo: "Beneficiário não encontrado." };

  const { data: row, error } = await ctx.client
    .from("solicitacao_reembolso")
    .insert({
      tenant_id: ctx.tenantId,
      beneficiario_id: beneficiarioId,
      descricao: descricao.trim(),
      valor,
      documento_nome: documentoNome,
      documento_tipo: documentoTipo,
      documento_base64: documentoBase64,
    })
    .select(COLUNAS_REEMBOLSO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar solicitação: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "solicitacao_reembolso",
    entidadeId: row.id,
    depois: { ...row, documento_base64: "[omitido]" } as unknown as Record<string, unknown>,
  });

  return {
    persistido: true,
    dados: {
      id: row.id,
      beneficiario: { id: beneficiarioRow.id, nome: beneficiarioRow.nome },
      descricao: row.descricao,
      valor: row.valor,
      documentoNome: row.documento_nome,
      documentoTipo: row.documento_tipo,
      status: row.status,
      criadoEm: row.criado_em,
    },
  };
}

/** Lista solicitações de reembolso do tenant. */
export async function listarSolicitacoesReembolso(): Promise<ResultadoBeneficiario<SolicitacaoReembolso[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client.from("solicitacao_reembolso").select(COLUNAS_REEMBOLSO).eq("tenant_id", ctx.tenantId).order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const rows = data as ReembolsoRow[];
  const idsBeneficiarios = [...new Set(rows.map((r) => r.beneficiario_id))];
  const beneficiariosPorId = new Map<string, { id: string; nome: string }>();
  if (idsBeneficiarios.length > 0) {
    const { data: beneficiarios } = await ctx.client.from("beneficiario").select("id, nome").eq("tenant_id", ctx.tenantId).in("id", idsBeneficiarios);
    for (const b of (beneficiarios as { id: string; nome: string }[] | null) ?? []) beneficiariosPorId.set(b.id, b);
  }

  const lista: SolicitacaoReembolso[] = [];
  for (const row of rows) {
    const beneficiario = beneficiariosPorId.get(row.beneficiario_id);
    if (beneficiario) {
      lista.push({
        id: row.id,
        beneficiario,
        descricao: row.descricao,
        valor: row.valor,
        documentoNome: row.documento_nome,
        documentoTipo: row.documento_tipo,
        status: row.status,
        criadoEm: row.criado_em,
      });
    }
  }
  return { persistido: true, dados: lista };
}
