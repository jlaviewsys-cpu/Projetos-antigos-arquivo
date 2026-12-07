import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, auditLogsTable } from "@workspace/db";
import { requireAdmin } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/audit-logs", requireAdmin, async (req, res): Promise<void> => {
  const conditions = [];
  if (typeof req.query.entidade === "string" && req.query.entidade) {
    conditions.push(eq(auditLogsTable.entidade, req.query.entidade));
  }
  if (typeof req.query.acao === "string" && req.query.acao) {
    conditions.push(eq(auditLogsTable.acao, req.query.acao));
  }
  const logs = await db
    .select()
    .from(auditLogsTable)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(auditLogsTable.createdAt))
    .limit(500);
  res.json(logs);
});

export default router;
