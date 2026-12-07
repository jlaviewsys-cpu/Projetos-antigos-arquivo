import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { employeesTable } from "./employees";

// GED — Gestão Eletrônica de Documentos + Assinatura Eletrônica
export const documentsTable = pgTable("documents", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").references(() => employeesTable.id, { onDelete: "set null" }),
  titulo: text("titulo").notNull(),
  categoria: text("categoria").notNull().default("outros"), // contrato | atestado | portaria | oficio | declaracao | outros
  fileName: text("file_name").notNull(),
  contentType: text("content_type").notNull(),
  tamanho: integer("tamanho").notNull(),
  conteudoBase64: text("conteudo_base64").notNull(),
  // Assinatura eletrônica
  assinadoPor: text("assinado_por"),
  assinadoCpf: text("assinado_cpf"),
  assinadoEm: timestamp("assinado_em", { withTimezone: true }),
  hashAssinatura: text("hash_assinatura"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDocumentSchema = createInsertSchema(documentsTable).omit({
  id: true,
  createdAt: true,
  assinadoPor: true,
  assinadoCpf: true,
  assinadoEm: true,
  hashAssinatura: true,
});
export type InsertDocument = z.infer<typeof insertDocumentSchema>;
export type Document = typeof documentsTable.$inferSelect;
