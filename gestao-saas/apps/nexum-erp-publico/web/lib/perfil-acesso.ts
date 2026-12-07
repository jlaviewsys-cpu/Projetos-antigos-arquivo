"use client";
// R32/R33 — perfil de acesso: simulação de RBAC sem Supabase Auth ainda (ver R35). O perfil
// escolhido no seletor do header fica em localStorage e é enviado como header
// `x-papel-acesso` em toda chamada à API (injetado via patch de fetch em
// perfil-acesso-provider.tsx) — o middleware da API decide o que cada perfil pode fazer.
import { useEffect, useState } from "react";
import type { PapelAcesso } from "@gestao/types";

export const PAPEIS_ACESSO: PapelAcesso[] = ["ADMIN", "RH", "FINANCEIRO", "AUDITOR", "RESTRITO"];

export const ROTULO_PAPEL: Record<PapelAcesso, string> = {
  ADMIN: "Administrador",
  RH: "Recursos Humanos",
  FINANCEIRO: "Financeiro",
  AUDITOR: "Auditor (somente leitura)",
  RESTRITO: "Perfil restrito (sem Folha)",
};

const CHAVE_STORAGE = "gestaosaas:papel-acesso";
const EVENTO_MUDANCA = "gestaosaas:papel-acesso-mudou";

export function obterPapelAcesso(): PapelAcesso {
  if (typeof window === "undefined") return "ADMIN";
  const salvo = window.localStorage.getItem(CHAVE_STORAGE);
  return (PAPEIS_ACESSO as string[]).includes(salvo ?? "") ? (salvo as PapelAcesso) : "ADMIN";
}

export function definirPapelAcesso(papel: PapelAcesso) {
  window.localStorage.setItem(CHAVE_STORAGE, papel);
  window.dispatchEvent(new CustomEvent(EVENTO_MUDANCA, { detail: papel }));
}

/** Hook reativo — componentes re-renderizam quando o perfil muda em qualquer lugar da página. */
export function usePapelAcesso(): [PapelAcesso, (p: PapelAcesso) => void] {
  const [papel, setPapelState] = useState<PapelAcesso>("ADMIN");

  useEffect(() => {
    setPapelState(obterPapelAcesso());
    const ouvir = (e: Event) => setPapelState((e as CustomEvent<PapelAcesso>).detail);
    window.addEventListener(EVENTO_MUDANCA, ouvir);
    return () => window.removeEventListener(EVENTO_MUDANCA, ouvir);
  }, []);

  return [papel, definirPapelAcesso];
}

/** Módulos (rota da sidebar) bloqueados por perfil — R32: "perfil restrito tenta acessar Folha". */
const MODULOS_BLOQUEADOS: Partial<Record<PapelAcesso, string[]>> = {
  RESTRITO: ["/folha"],
};

export function perfilPermiteModulo(papel: PapelAcesso, href: string): boolean {
  return !(MODULOS_BLOQUEADOS[papel] ?? []).includes(href);
}

export { CHAVE_STORAGE as CHAVE_STORAGE_PAPEL_ACESSO };
