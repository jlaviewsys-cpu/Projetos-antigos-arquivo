"use client";
// Injeta o header `x-papel-acesso` em toda chamada fetch("/api/...") — evita ter que editar
// as dezenas de páginas que já chamam fetch diretamente. Monta uma vez no layout raiz.
import { useEffect } from "react";
import { obterPapelAcesso } from "@/lib/perfil-acesso";

export function PerfilAcessoProvider() {
  useEffect(() => {
    const fetchOriginal = window.fetch.bind(window);
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
      if (url.startsWith("/api/")) {
        const headers = new Headers(init?.headers ?? (typeof input !== "string" && !(input instanceof URL) ? input.headers : undefined));
        headers.set("x-papel-acesso", obterPapelAcesso());
        return fetchOriginal(input, { ...init, headers });
      }
      return fetchOriginal(input, init);
    };
    return () => { window.fetch = fetchOriginal; };
  }, []);

  return null;
}
