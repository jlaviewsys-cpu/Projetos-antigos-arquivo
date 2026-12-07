// apps/api/src/esocial/persistencia.ts — R03/R15: persistência dos eventos do
// eSocial no Supabase. Best-effort na gravação (mesmo padrão de folha/conciliacao/
// siafem): o XML gerado sempre volta ao usuário, mesmo que o Supabase esteja fora
// do ar. A diferença aqui é o dado em si: o evento é gravado com status 'gerado'
// assim que o XML existe, e atualizado depois conforme o resultado do envio —
// porque a evidência exigida pelo requisito inclui "o que foi gerado", não só
// "o que foi confirmado pelo governo" (ver 0006_esocial.sql).
import type { EventoESocial, ReciboESocial, TipoEventoESocial } from "../../../integrations/esocial/index.js";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";
import { gravarAuditoria } from "../db/auditoria.js";

export interface ResultadoPersistenciaESocial {
  persistido: boolean;
  motivo?: string;
  eventoId?: string;
}

export interface EventoESocialRegistro {
  id: string;
  tipo: TipoEventoESocial;
  cpf: string;
  xmlGerado: string;
  protocolo: string | null;
  status: "gerado" | "enviado" | "processado" | "rejeitado";
  mensagem: string | null;
  criadoEm: string;
}

/** Grava o evento assim que o XML foi montado (mesmo antes de tentar enviar). */
export async function persistirEventoGerado(evento: EventoESocial, xml: string): Promise<ResultadoPersistenciaESocial> {
  const client = supabaseAdmin();
  if (!client) return { persistido: false, motivo: "Supabase não configurado (ver apps/api/.env.example)." };

  try {
    const tenantId = await tenantUnicoId(client);
    if (!tenantId) {
      return { persistido: false, motivo: "Nenhum tenant cadastrado — rode 0001_fundacao.sql e crie um tenant antes de persistir." };
    }

    const { data: row, error } = await client
      .from("evento_esocial")
      .insert({
        tenant_id: tenantId,
        tipo: evento.tipo,
        cpf: evento.cpf,
        payload: evento.payload,
        xml_gerado: xml,
        status: "gerado",
        criado_por: null, // sem Auth ainda (R32/R33 pendente)
      })
      .select("id")
      .single();
    if (error || !row) return { persistido: false, motivo: `Falha ao gravar evento_esocial: ${error?.message ?? "sem retorno"}` };

    await gravarAuditoria(client, {
      tenantId: tenantId,
      acao: "CREATE",
      entidade: "evento_esocial",
      entidadeId: row.id,
      depois: { tipo: evento.tipo, cpf: evento.cpf, status: "gerado" },
    });

    return { persistido: true, eventoId: row.id as string };
  } catch (e) {
    const mensagem = e instanceof Error ? e.message : "erro desconhecido";
    return { persistido: false, motivo: `Falha inesperada ao persistir evento: ${mensagem}` };
  }
}

/** Atualiza o status após a tentativa de envio (sucesso, rejeição, ou falha de transporte). */
export async function atualizarStatusEnvio(
  eventoId: string,
  status: "enviado" | "rejeitado",
  recibo: { protocolo?: string; mensagem?: string }
): Promise<void> {
  const client = supabaseAdmin();
  if (!client) return; // best-effort — sem cliente, não há o que atualizar

  try {
    const tenantId = await tenantUnicoId(client);
    if (!tenantId) return;

    const { error } = await client
      .from("evento_esocial")
      .update({
        status,
        protocolo: recibo.protocolo ?? null,
        mensagem: recibo.mensagem ?? null,
        enviado_em: new Date().toISOString(),
      })
      .eq("id", eventoId)
      .eq("tenant_id", tenantId);
    if (error) return;

    await gravarAuditoria(client, {
      tenantId: tenantId,
      acao: "UPDATE",
      entidade: "evento_esocial",
      entidadeId: eventoId,
      antes: { status: "gerado" },
      depois: { status, ...recibo },
    });
  } catch {
    // best-effort: não pode quebrar a resposta da rota por falha no rastreio
  }
}

export async function listarEventos(): Promise<EventoESocialRegistro[]> {
  const client = supabaseAdmin();
  if (!client) return [];
  const tenantId = await tenantUnicoId(client);
  if (!tenantId) return [];

  const { data, error } = await client
    .from("evento_esocial")
    .select("id, tipo, cpf, xml_gerado, protocolo, status, mensagem, criado_em")
    .eq("tenant_id", tenantId)
    .order("criado_em", { ascending: false })
    .limit(50);
  if (error || !data) return [];

  return data.map((r) => ({
    id: r.id as string,
    tipo: r.tipo as TipoEventoESocial,
    cpf: r.cpf as string,
    xmlGerado: r.xml_gerado as string,
    protocolo: (r.protocolo as string | null) ?? null,
    status: r.status as EventoESocialRegistro["status"],
    mensagem: (r.mensagem as string | null) ?? null,
    criadoEm: r.criado_em as string,
  }));
}

export type { ReciboESocial };
