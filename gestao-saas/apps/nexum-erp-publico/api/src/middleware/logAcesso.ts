// api/src/middleware/logAcesso.ts — R36: log de acessos + tempo de resposta real de cada
// requisição, para suportar o cenário de múltiplos logins simultâneos executando operações.
import type { NextFunction, Request, Response } from "express";
import { registrarAcesso } from "../performance/buffer.js";

export function logAcesso(req: Request, res: Response, next: NextFunction) {
  const inicio = process.hrtime.bigint();
  res.on("finish", () => {
    const duracaoMs = Number(process.hrtime.bigint() - inicio) / 1_000_000;
    registrarAcesso({
      metodo: req.method,
      caminho: req.originalUrl.split("?")[0],
      status: res.statusCode,
      duracaoMs: Math.round(duracaoMs * 100) / 100,
      papelAcesso: req.header("x-papel-acesso") ?? null,
      ocorridoEm: new Date().toISOString(),
    });
  });
  next();
}
