import type { Request, Response, NextFunction } from "express";
import { db, auditLogsTable, type User } from "@workspace/db";
import { SESSION_COOKIE, verifySessionToken, getUserById } from "../lib/auth";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

const PUBLIC_PATHS = ["/healthz", "/auth/login", "/auth/logout"];

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (PUBLIC_PATHS.includes(req.path)) {
    next();
    return;
  }
  const userId = verifySessionToken(req.cookies?.[SESSION_COOKIE]);
  if (!userId) {
    res.status(401).json({ error: "Não autenticado" });
    return;
  }
  const user = await getUserById(userId);
  if (!user || !user.ativo) {
    res.status(401).json({ error: "Sessão inválida" });
    return;
  }
  req.user = user;
  next();
}

export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (req.user?.perfil !== "admin") {
    res.status(403).json({ error: "Acesso restrito ao administrador" });
    return;
  }
  next();
}

/** Somente admin ou gestor (equipe de DP) — bloqueia o perfil servidor. */
export function requireStaff(req: Request, res: Response, next: NextFunction): void {
  if (req.user?.perfil !== "admin" && req.user?.perfil !== "gestor") {
    res.status(403).json({ error: "Acesso restrito à equipe de DP" });
    return;
  }
  next();
}

/**
 * Escopo do servidor: em consultas por funcionário, o perfil servidor
 * só enxerga os próprios dados (força employeeId = do próprio usuário).
 */
export function scopeToOwnEmployee(req: Request, res: Response, next: NextFunction): void {
  if (req.user?.perfil === "servidor") {
    if (!req.user.employeeId) {
      res.status(403).json({ error: "Usuário sem vínculo de funcionário" });
      return;
    }
    // Express 5: req.query é getter — substitui o objeto inteiro
    Object.defineProperty(req, "query", {
      value: { ...req.query, employeeId: String(req.user.employeeId) },
      writable: true,
      configurable: true,
    });
  }
  next();
}

/** Trilha de auditoria: registra toda mutação (sem exclusão física). */
export function auditTrail(req: Request, res: Response, next: NextFunction): void {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method) || req.path === "/auth/login") {
    next();
    return;
  }
  res.on("finish", () => {
    if (res.statusCode >= 400) return;
    const entidade = req.path.split("/")[1] || "desconhecida";
    const entidadeId = req.path.split("/")[2];
    const acaoMap: Record<string, string> = { POST: "CREATE", PUT: "UPDATE", PATCH: "UPDATE", DELETE: "DELETE" };
    void db
      .insert(auditLogsTable)
      .values({
        userId: req.user?.id,
        userNome: req.user?.nome,
        acao: acaoMap[req.method] || req.method,
        entidade,
        entidadeId: entidadeId && /^\d+$/.test(entidadeId) ? entidadeId : null,
        detalhes: `${req.method} ${req.originalUrl}`,
        ip: req.ip,
      })
      .catch((err) => {
        req.log?.error?.(err, "Falha ao gravar trilha de auditoria");
      });
  });
  next();
}
