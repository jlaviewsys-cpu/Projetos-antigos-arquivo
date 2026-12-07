// api/src/jornada/persistencia.ts — Persistência de jornadas de trabalho (R04).
import type { DiaSemana, JornadaTrabalho } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { validarJornada } from "./motor.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoJornada<T> {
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

interface JornadaRow {
  id: string;
  nome: string;
  dias_semana: DiaSemana[];
  horario_entrada: string;
  horario_saida: string;
  carga_horaria_semanal: number;
  criado_em: string;
}
const COLUNAS_JORNADA = "id, nome, dias_semana, horario_entrada, horario_saida, carga_horaria_semanal, criado_em";
const paraJornada = (r: JornadaRow): JornadaTrabalho => ({
  id: r.id,
  nome: r.nome,
  diasSemana: r.dias_semana,
  horarioEntrada: r.horario_entrada,
  horarioSaida: r.horario_saida,
  cargaHorariaSemanal: r.carga_horaria_semanal,
  criadoEm: r.criado_em,
});

/** Cadastra uma jornada de trabalho. */
export async function criarJornada(
  nome: string,
  diasSemana: DiaSemana[],
  horarioEntrada: string,
  horarioSaida: string,
  cargaHorariaSemanal: number
): Promise<ResultadoJornada<JornadaTrabalho>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const validacao = validarJornada(diasSemana, horarioEntrada, horarioSaida, cargaHorariaSemanal);
  if (!validacao.valido) return { persistido: false, motivo: validacao.motivo };

  const { data: row, error } = await ctx.client
    .from("jornada_trabalho")
    .insert({ tenant_id: ctx.tenantId, nome, dias_semana: diasSemana, horario_entrada: horarioEntrada, horario_saida: horarioSaida, carga_horaria_semanal: cargaHorariaSemanal })
    .select(COLUNAS_JORNADA)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao gravar jornada: ${error?.message ?? "sem retorno"}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "CREATE",
    entidade: "jornada_trabalho",
    entidadeId: row.id,
    depois: row as unknown as Record<string, unknown>,
  });

  return { persistido: true, dados: paraJornada(row as JornadaRow) };
}

/** Lista as jornadas do tenant. */
export async function listarJornadas(): Promise<ResultadoJornada<JornadaTrabalho[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };
  const { data, error } = await ctx.client.from("jornada_trabalho").select(COLUNAS_JORNADA).eq("tenant_id", ctx.tenantId).order("nome");
  if (error) return { persistido: false, motivo: error.message, dados: [] };
  return { persistido: true, dados: (data as JornadaRow[]).map(paraJornada) };
}

/** Atribui uma jornada a um empregado. */
export async function atribuirJornada(empregadoId: string, jornadaId: string): Promise<ResultadoJornada<{ empregadoId: string; jornadaId: string }>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const { data: jornadaRow, error: erroJornada } = await ctx.client.from("jornada_trabalho").select("id").eq("tenant_id", ctx.tenantId).eq("id", jornadaId).maybeSingle();
  if (erroJornada) return { persistido: false, motivo: erroJornada.message };
  if (!jornadaRow) return { persistido: false, motivo: "Jornada não encontrada." };

  const { error } = await ctx.client.from("empregado").update({ jornada_id: jornadaId }).eq("tenant_id", ctx.tenantId).eq("id", empregadoId);
  if (error) return { persistido: false, motivo: `Falha ao atribuir jornada: ${error.message}` };

  await gravarAuditoria(ctx.client, {
    tenantId: ctx.tenantId,
    acao: "UPDATE",
    entidade: "empregado",
    entidadeId: empregadoId,
    depois: { jornada_id: jornadaId },
  });

  return { persistido: true, dados: { empregadoId, jornadaId } };
}

/** Lista empregados com a jornada atribuída (join simples, sem embed do PostgREST). */
export async function listarEmpregadosComJornada(): Promise<ResultadoJornada<Array<{ id: string; matricula: string; nome: string; jornada: JornadaTrabalho | null }>>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data: empregados, error } = await ctx.client.from("empregado").select("id, matricula, nome, jornada_id").eq("tenant_id", ctx.tenantId).order("nome");
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  const idsJornadas = [...new Set((empregados as Array<{ jornada_id: string | null }>).map((e) => e.jornada_id).filter((v): v is string => !!v))];
  const jornadasPorId = new Map<string, JornadaRow>();
  if (idsJornadas.length > 0) {
    const { data: jornadas } = await ctx.client.from("jornada_trabalho").select(COLUNAS_JORNADA).eq("tenant_id", ctx.tenantId).in("id", idsJornadas);
    for (const j of (jornadas as JornadaRow[] | null) ?? []) jornadasPorId.set(j.id, j);
  }

  const lista = (empregados as Array<{ id: string; matricula: string; nome: string; jornada_id: string | null }>).map((e) => {
    const jornadaRow = e.jornada_id ? jornadasPorId.get(e.jornada_id) : undefined;
    return { id: e.id, matricula: e.matricula, nome: e.nome, jornada: jornadaRow ? paraJornada(jornadaRow) : null };
  });

  return { persistido: true, dados: lista };
}
