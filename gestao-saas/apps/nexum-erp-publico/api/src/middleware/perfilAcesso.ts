// api/src/middleware/perfilAcesso.ts — R33: auditor tem acesso somente-leitura em todo o
// sistema. O perfil vem do header `x-papel-acesso` (injetado pelo front — ver
// web/components/perfil-acesso-provider.tsx), mesmo padrão de "quem sou eu" informado na hora
// já usado no resto do sistema (sem Supabase Auth ainda — ver R35).
import type { NextFunction, Request, Response } from "express";
import type { PapelAcesso } from "@gestao/types";

const METODOS_LEITURA = new Set(["GET", "HEAD", "OPTIONS"]);

export function bloquearEscritaDeAuditor(req: Request, res: Response, next: NextFunction) {
  const papel = req.header("x-papel-acesso") as PapelAcesso | undefined;
  if (papel === "AUDITOR" && !METODOS_LEITURA.has(req.method)) {
    return res.status(403).json({
      ok: false,
      error: {
        codigo: "ACESSO_NEGADO",
        mensagem: "Perfil auditor tem acesso somente leitura — edição/exclusão bloqueada neste sistema.",
      },
    });
  }
  return next();
}
