// api/src/contexto/requisicao.ts — NX-1 R10: quem está agindo, disponível em
// qualquer camada sem precisar passar parâmetro por dezenas de funções.
//
// Usa AsyncLocalStorage (nativo do Node) — o contexto acompanha a cadeia de
// await da requisição inteira e é isolado entre requisições concorrentes, o
// que importa porque o R36 prevê múltiplos perfis operando ao mesmo tempo.
import { AsyncLocalStorage } from "node:async_hooks";

export interface ContextoRequisicao {
  /** id na tabela `usuario` — vai para audit_log.ator_id (R10). */
  usuarioId: string | null;
  /** Papel vindo do header x-papel-acesso (R32/R33), enquanto não há login real. */
  papelAcesso: string | null;
  /** IP de origem — exigido pela R10 na trilha de auditoria. */
  ip: string | null;
}

const armazenamento = new AsyncLocalStorage<ContextoRequisicao>();

export function executarComContexto<T>(contexto: ContextoRequisicao, fn: () => T): T {
  return armazenamento.run(contexto, fn);
}

/** Contexto da requisição atual. Fora de uma requisição (teste, script), volta vazio. */
export function contextoAtual(): ContextoRequisicao {
  return armazenamento.getStore() ?? { usuarioId: null, papelAcesso: null, ip: null };
}
