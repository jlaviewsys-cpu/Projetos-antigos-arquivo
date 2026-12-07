// api/src/painel/persistencia.ts — Persistência dos painéis salvos (R38). Só a definição do
// filtro é persistida; os dados em si vêm sempre ao vivo do dataset (R24) na hora de exibir.
import type { FiltroPainel, PainelSalvo } from "@gestao/types";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { validarPainel } from "./motor.js";

export interface ResultadoPainel<T> {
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

interface PainelRow {
  id: string;
  nome: string;
  dataset: string;
  filtros: FiltroPainel[];
  criado_em: string;
}
const COLUNAS_PAINEL = "id, nome, dataset, filtros, criado_em";

function paraPainel(row: PainelRow): PainelSalvo {
  return { id: row.id, nome: row.nome, dataset: row.dataset, filtros: row.filtros, criadoEm: row.criado_em };
}

export async function salvarPainel(nome: string, dataset: string, filtros: FiltroPainel[]): Promise<ResultadoPainel<PainelSalvo>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo };

  const validacao = validarPainel(nome, dataset, filtros);
  if (!validacao.valido) return { persistido: false, motivo: validacao.motivo };

  const { data: row, error } = await ctx.client
    .from("painel_salvo")
    .insert({ tenant_id: ctx.tenantId, nome: nome.trim(), dataset, filtros })
    .select(COLUNAS_PAINEL)
    .single();
  if (error || !row) return { persistido: false, motivo: `Falha ao salvar painel: ${error?.message ?? "sem retorno"}` };

  return { persistido: true, dados: paraPainel(row as PainelRow) };
}

export async function listarPaineis(): Promise<ResultadoPainel<PainelSalvo[]>> {
  const ctx = await comTenant();
  if (!ctx.ok) return { persistido: false, motivo: ctx.motivo, dados: [] };

  const { data, error } = await ctx.client.from("painel_salvo").select(COLUNAS_PAINEL).eq("tenant_id", ctx.tenantId).order("criado_em", { ascending: false });
  if (error) return { persistido: false, motivo: error.message, dados: [] };

  return { persistido: true, dados: (data as PainelRow[]).map(paraPainel) };
}
