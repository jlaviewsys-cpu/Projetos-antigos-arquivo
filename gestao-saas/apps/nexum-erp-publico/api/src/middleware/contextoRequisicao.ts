// api/src/middleware/contextoRequisicao.ts — NX-1 R10.
// Resolve QUEM está agindo e deixa disponível para toda a requisição.
//
// Enquanto não há login real (R35/SSO em backlog), o papel vem do header
// x-papel-acesso e é resolvido para um usuário concreto da tabela `usuario`
// (os semeados pela migration 0042, com provedor_id 'demo:<PAPEL>').
// Na Fase 2, este middleware passa a ler o token do Keycloak e resolver pelo
// provedor_id real — nenhuma outra camada muda.
import type { NextFunction, Request, Response } from "express";
import { executarComContexto } from "../contexto/requisicao.js";
import { supabaseAdmin, tenantUnicoId } from "../db/supabaseAdmin.js";

/** Cache de provedor_id -> usuario.id. Evita uma consulta por requisição. */
const cacheUsuarios = new Map<string, string | null>();

async function resolverUsuario(papel: string | null): Promise<string | null> {
  if (!papel) return null;

  const provedorId = `demo:${papel}`;
  const emCache = cacheUsuarios.get(provedorId);
  if (emCache !== undefined) return emCache;

  const client = supabaseAdmin();
  if (!client) return null;

  const tenantId = await tenantUnicoId(client);
  if (!tenantId) return null;

  const { data } = await client
    .from("usuario")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("provedor_id", provedorId)
    .is("excluido_em", null)
    .maybeSingle();

  const id = (data as { id: string } | null)?.id ?? null;
  cacheUsuarios.set(provedorId, id);
  return id;
}

export function contextoRequisicao(req: Request, res: Response, next: NextFunction) {
  const papelAcesso = req.header("x-papel-acesso") ?? null;
  const ip = req.header("x-forwarded-for")?.split(",")[0]?.trim() ?? req.ip ?? null;

  // Resolver o usuário é uma ida ao banco; não vale a pena bloquear requisição
  // de leitura por isso. Segue com ator nulo se falhar — a rota não quebra por
  // causa da auditoria (mesmo espírito best-effort do resto da persistência).
  resolverUsuario(papelAcesso)
    .catch(() => null)
    .then((usuarioId) => {
      executarComContexto({ usuarioId, papelAcesso, ip }, () => next());
    });
}
