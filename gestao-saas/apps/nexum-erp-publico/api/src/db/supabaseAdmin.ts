// apps/api/src/db/supabaseAdmin.ts — Client Supabase server-side (service role).
// SERVICE_ROLE_KEY ignora RLS de propósito: a API já é o backend confiável, então ELA
// é responsável por só gravar dentro do tenant certo (nunca confiar em tenant_id vindo
// do front). NUNCA importar este arquivo no apps/web. Chaves só em .env.local (gitignored).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cliente: SupabaseClient<any, any, any> | null | undefined;

/**
 * Devolve o client Supabase, ou `null` se as env vars não estiverem configuradas.
 * Propositalmente não lança erro aqui — quem persiste decide se trata isso como
 * best-effort (não bloquear o cálculo) ou como falha dura.
 */
export function supabaseAdmin(): SupabaseClient<any, any, any> | null {
  if (cliente !== undefined) return cliente;

  const url = process.env.SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) {
    console.warn(
      "[supabaseAdmin] SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY ausentes — persistência desligada (ver apps/api/.env.example)."
    );
    cliente = null;
    return cliente;
  }

  const schema = process.env.SUPABASE_SCHEMA || "sistema_licitacao";
  cliente = createClient(url, chave, {
    auth: { persistSession: false },
    db: { schema },
  });
  return cliente;
}

/**
 * Tenant único da PoC: busca a primeira linha de `tenant`. Provisório — some quando
 * a Auth (R32/R33) entrar e tenant_id passar a vir de auth.uid()/profile. Ver STATUS.md.
 */
export async function tenantUnicoId(client: SupabaseClient): Promise<string | null> {
  const { data, error } = await client.from("tenant").select("id").limit(1).maybeSingle();
  if (error || !data) return null;
  return data.id as string;
}
