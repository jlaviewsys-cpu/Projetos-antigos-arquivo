// api/src/capacitacao/persistencia.ts — Persistência de cursos de capacitação (R09).
import type { CursoCapacitacao, EmpregadoResumo, InscricaoCapacitacao, ModalidadeCurso } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { avaliarInscricaoCurso } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoCapacitacao<T> {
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

interface CursoRow {
  id: string;
  nome: string;
  modalidade: ModalidadeCurso;
  carga_horaria: number;
  data_inicio: string;
  data_fim: string;
  vagas: number;
  criado_em: string;
}
const COLUNAS_CURSO = "id, nome, modalidade, carga_horaria, data_inicio, data_fim, vagas, criado_em";

async function contarInscritos(client: NonNullable<ReturnType<typeof supabaseAdmin>>, tenantId: string, cursoId: string): Promise<number> {
  const { count } = await client.from("inscricao_capacitacao").select("id", { count: "exact", head: true }).eq("tenant_id", tenantId).eq("curso_id", cursoId);
  return count ?? 0;
}

function paraCurso(row: CursoRow, inscritos: number): CursoCapacitacao {
  return {
    id: row.id,
    nome: row.nome,
    modalidade: row.modalidade,
    cargaHoraria: row.carga_horaria,
    dataInicio: row.data_inicio,
    dataFim: row.data_fim,
    vagas: row.vagas,
    inscritos,
    criadoEm: row.criado_em,
  };
}

/** Cadastra um curso de capacitação. */
export async function criarCurso(
  nome: string,
  modalidade: ModalidadeCurso,
  cargaHoraria: number,
  dataInicio: string,
  dataFim: string,
  vagas: number
): Promise<ResultadoCapacitacao<CursoCapacitacao>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: row, error } = await ctx.client
    .from("curso_capacitacao")
    .insert({ tenant_id: ctx.tenantId, nome, modalidade, carga_horaria: cargaHoraria, data_inicio: dataInicio, data_fim: dataFim, vagas })
    .select(COLUNAS_CURSO)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar curso: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "curso_capacitacao",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraCurso(row as CursoRow, 0) };
}

/** Lista os cursos do tenant, com a contagem de inscritos calculada ao vivo. */
export async function listarCursos(): Promise<ResultadoCapacitacao<CursoCapacitacao[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };
  const { data, error } = await ctx.client.from("curso_capacitacao").select(COLUNAS_CURSO).eq("tenant_id", ctx.tenantId).order("data_inicio", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const lista: CursoCapacitacao[] = [];
  for (const row of data as CursoRow[]) lista.push(paraCurso(row, await contarInscritos(ctx.client, ctx.tenantId, row.id)));
  return { persistido: true, dados: lista };
}

/** Inscreve um empregado num curso — só se houver vaga e ele ainda não estiver inscrito. */
export async function inscreverEmCurso(cursoId: string, empregadoId: string): Promise<ResultadoCapacitacao<InscricaoCapacitacao>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: cursoRow, error: erroCurso } = await ctx.client.from("curso_capacitacao").select(COLUNAS_CURSO).eq("tenant_id", ctx.tenantId).eq("id", cursoId).maybeSingle();
  if (erroCurso) return { persistido: false, motivo: erroCurso.message };
  if (!cursoRow) return { persistido: false, motivo: "Curso não encontrado." };

  const { data: empregadoRow, error: erroEmpregado } = await ctx.client.from("empregado").select("id, matricula, nome").eq("tenant_id", ctx.tenantId).eq("id", empregadoId).maybeSingle();
  if (erroEmpregado) return { persistido: false, motivo: erroEmpregado.message };
  if (!empregadoRow) return { persistido: false, motivo: "Empregado não encontrado." };

  const { data: existente } = await ctx.client
    .from("inscricao_capacitacao")
    .select("id")
    .eq("tenant_id", ctx.tenantId)
    .eq("curso_id", cursoId)
    .eq("empregado_id", empregadoId)
    .maybeSingle();

  const inscritosAtuais = await contarInscritos(ctx.client, ctx.tenantId, cursoId);
  const avaliacao = avaliarInscricaoCurso((cursoRow as CursoRow).vagas, inscritosAtuais, !!existente);
  if (!avaliacao.permitido) return { persistido: false, motivo: avaliacao.motivo };

  const { data: row, error } = await ctx.client
    .from("inscricao_capacitacao")
    .insert({ tenant_id: ctx.tenantId, curso_id: cursoId, empregado_id: empregadoId })
    .select("id, inscrito_em")
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar inscrição: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "inscricao_capacitacao",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  const curso = cursoRow as CursoRow;
  return {
    persistido: true,
    dados: {
      id: row.id,
      curso: { id: curso.id, nome: curso.nome },
      empregado: empregadoRow as EmpregadoResumo,
      inscritoEm: row.inscrito_em,
    },
  };
}
