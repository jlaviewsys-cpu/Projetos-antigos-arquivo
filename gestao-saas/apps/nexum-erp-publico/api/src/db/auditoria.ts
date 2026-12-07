// api/src/db/auditoria.ts — NX-1 R10: ponto ÚNICO de gravação na trilha.
//
// Antes, cada módulo montava o insert do audit_log na mão e passava
// `ator_id: null` (27 pontos no código). Auditoria sem ator identificado não
// vale como controle em edital, e um ponto único garante que ninguém esqueça
// de preencher o ator ao criar um módulo novo.
//
// O ator vem do contexto da requisição (AsyncLocalStorage), então nenhuma
// função de persistência precisa receber "quem" como parâmetro.
import type { SupabaseClient } from "@supabase/supabase-js";
import { contextoAtual } from "../contexto/requisicao.js";

export type AcaoAuditoria = "CREATE" | "UPDATE" | "DELETE" | "APPROVE" | "REJECT" | "EXECUTE";

export interface EntradaAuditoria {
  tenantId: string;
  acao: AcaoAuditoria;
  entidade: string;
  entidadeId: string | null;
  antes?: Record<string, unknown> | null;
  depois?: Record<string, unknown> | null;
}

export interface ResultadoAuditoria {
  ok: boolean;
  /** Mensagem do erro quando `ok` é false. */
  erro?: string;
}

/**
 * Grava um evento na trilha de auditoria, atribuído ao usuário da requisição.
 *
 * Nunca lança: uma falha ao auditar não derruba a operação de negócio que já
 * foi persistida. Mas SEMPRE loga, e devolve o resultado — assim quem quiser
 * tratar a falha como erro duro (ex.: conciliação, folha, SIAFEM) continua
 * podendo, sem obrigar os outros 24 pontos de chamada a fazer o mesmo.
 */
export async function gravarAuditoria(
  client: SupabaseClient<any, any, any>,
  entrada: EntradaAuditoria
): Promise<ResultadoAuditoria> {
  const { usuarioId, ip } = contextoAtual();

  const { error } = await client.from("audit_log").insert({
    tenant_id: entrada.tenantId,
    ator_id: usuarioId,
    acao: entrada.acao,
    entidade: entrada.entidade,
    entidade_id: entrada.entidadeId,
    antes: entrada.antes ?? null,
    depois: ip ? { ...(entrada.depois ?? {}), _ip: ip } : (entrada.depois ?? null),
  });

  if (error) {
    console.error(
      `[auditoria] falha ao gravar ${entrada.acao} em ${entrada.entidade}/${entrada.entidadeId}: ${error.message}`
    );
    return { ok: false, erro: error.message };
  }
  return { ok: true };
}
