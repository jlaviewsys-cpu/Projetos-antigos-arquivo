import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { employeesTable } from "./employees";

// Processos e requerimentos eletrônicos (workflow de aprovação)
export const requerimentosTable = pgTable("requerimentos", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employeesTable.id, { onDelete: "cascade" }),
  tipo: text("tipo").notNull(), // ferias | abono | declaracao | alteracao_cadastral | licenca | outros
  descricao: text("descricao").notNull(),
  status: text("status").notNull().default("pendente"), // pendente | em_analise | aprovado | rejeitado
  parecer: text("parecer"),
  aprovadorNome: text("aprovador_nome"),
  decididoEm: timestamp("decidido_em", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertRequerimentoSchema = createInsertSchema(requerimentosTable).omit({
  id: true,
  createdAt: true,
  decididoEm: true,
});
export type InsertRequerimento = z.infer<typeof insertRequerimentoSchema>;
export type Requerimento = typeof requerimentosTable.$inferSelect;
