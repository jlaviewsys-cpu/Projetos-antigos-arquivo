import { pgTable, text, serial, integer, date, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { employeesTable } from "./employees";

// SST — Saúde e Segurança do Trabalho (ASO)
export const asoExamsTable = pgTable("aso_exams", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employeesTable.id, { onDelete: "cascade" }),
  tipo: text("tipo").notNull(), // admissional | periodico | retorno_trabalho | mudanca_funcao | demissional
  data: date("data", { mode: "string" }).notNull(),
  validade: date("validade", { mode: "string" }),
  resultado: text("resultado").notNull().default("apto"), // apto | inapto
  medico: text("medico"),
  crm: text("crm"),
  observacao: text("observacao"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertAsoExamSchema = createInsertSchema(asoExamsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertAsoExam = z.infer<typeof insertAsoExamSchema>;
export type AsoExam = typeof asoExamsTable.$inferSelect;

// Ocorrências administrativas
export const occurrencesTable = pgTable("occurrences", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employeesTable.id, { onDelete: "cascade" }),
  tipo: text("tipo").notNull(), // advertencia | suspensao | elogio | falta | atestado | acidente_trabalho
  data: date("data", { mode: "string" }).notNull(),
  descricao: text("descricao").notNull(),
  registradoPor: text("registrado_por"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertOccurrenceSchema = createInsertSchema(occurrencesTable).omit({
  id: true,
  createdAt: true,
});
export type InsertOccurrence = z.infer<typeof insertOccurrenceSchema>;
export type Occurrence = typeof occurrencesTable.$inferSelect;
