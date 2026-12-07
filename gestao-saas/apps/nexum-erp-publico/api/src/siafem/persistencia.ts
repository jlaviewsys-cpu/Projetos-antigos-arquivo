// apps/api/src/siafem/persistencia.ts — Persistência da integração SIAFEM (R27) no Supabase.
// Mesmo padrão best-effort de folha/conciliacao: o monitor de envio/retorno (em memória,
// no SiafemSimuladoAdapter) sempre funciona mesmo sem Supabase configurado — isto aqui só
// espelha o histórico pra auditoria (audit_log, R34), seguindo 0004_siafem.sql.
import type { LiquidacaoDespesa, StatusIntegracao } from "../../../integrations/siafem/index.js";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoPersistenciaSiafem {
  persistido: boolean;
  motivo?: string;
}

/** Chamado no envio (POST /liquidacoes) — grava a liquidação com status 'enviado'. */
export async function persistirEnvioSiafem(
  entrada: LiquidacaoDespesa,
  status: StatusIntegracao
): Promise<ResultadoPersistenciaSiafem> {
  const client = supabaseAdmin();
  if (!client) {
    return { persistido: false, motivo: "Supabase não configurado (ver apps/api/.env.example)." };
  }
  try {
    const tenantId = await tenantUnicoId(client);
    if (!tenantId) {
      return {
        persistido: false,
        motivo: "Nenhum tenant cadastrado — rode 0001_fundacao.sql e crie um tenant antes de persistir.",
      };
    }

    const { data: row, error: erroInsert } = await client
      .from("liquidacao_siafem")
      .insert({
        tenant_id: tenantId,
        protocolo: status.id,
        empenho: entrada.empenho,
        valor: entrada.valor,
        favorecido: entrada.favorecido,
        competencia: entrada.competencia,
        status: status.status,
        mensagem: status.mensagem ?? null,
        enviado_em: status.enviadoEm,
        criado_por: null, // sem Auth ainda (R32/R33 pendente)
      })
      .select("id")
      .single();
    if (erroInsert || !row) {
      return { persistido: false, motivo: `Falha ao gravar liquidacao_siafem: ${erroInsert?.message ?? "sem retorno"}` };
    }

    const auditoria = await gravarAuditoria(client, {
      tenantId: tenantId,
      acao: "CREATE",
      entidade: "liquidacao_siafem",
      entidadeId: row.id,
      depois: { ...entrada, ...status } as unknown as Record<string, unknown>,
    });
    if (!auditoria.ok) {
      return { persistido: false, motivo: `Liquidação gravada, mas falhou o audit_log: ${auditoria.erro}` };
    }

    return { persistido: true };
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "erro desconhecido";
    return { persistido: false, motivo: `Falha inesperada ao persistir: ${mensagem}` };
  }
}

/**
 * Chamado no polling (GET /monitor) — quando o retorno simulado chega (status deixa de ser
 * 'enviado'), atualiza a linha gravada. Idempotente: se a linha já estiver com esse status,
 * ou não existir (nunca foi persistida no envio), não faz nada — silencioso de propósito,
 * porque isso é chamado a cada 2s pelo polling da tela e não pode gerar ruído no audit_log.
 */
export async function persistirRetornoSiafem(status: StatusIntegracao): Promise<void> {
  if (status.status === "enviado" || !status.retornoEm) return; // ainda não chegou retorno

  const client = supabaseAdmin();
  if (!client) return;

  try {
    const tenantId = await tenantUnicoId(client);
    if (!tenantId) return;

    const { data: atual } = await client
      .from("liquidacao_siafem")
      .select("id, status")
      .eq("tenant_id", tenantId)
      .eq("protocolo", status.id)
      .maybeSingle();
    if (!atual || atual.status !== "enviado") return; // não persistido, ou já atualizado antes

    const { error: erroUpdate } = await client
      .from("liquidacao_siafem")
      .update({ status: status.status, mensagem: status.mensagem ?? null, retorno_em: status.retornoEm })
      .eq("id", atual.id);
    if (erroUpdate) return; // best-effort: falha silenciosa, não há usuário esperando resposta síncrona aqui

    await gravarAuditoria(client, {
      tenantId: tenantId,
      acao: "UPDATE",
      entidade: "liquidacao_siafem",
      entidadeId: atual.id,
      antes: { status: "enviado" },
      depois: status as unknown as Record<string, unknown>,
    });
  } catch {
    // best-effort silencioso — chamado a cada poll, não pode derrubar /monitor
  }
}
