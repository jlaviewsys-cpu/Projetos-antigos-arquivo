import { pgTable, text, serial, integer, numeric, boolean, date, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { employeesTable } from "./employees";

// Capacitação (treinamentos)
export const trainingsTable = pgTable("trainings", {
  id: serial("id").primaryKey(),
  titulo: text("titulo").notNull(),
  descricao: text("descricao"),
  instrutor: text("instrutor"),
  dataInicio: date("data_inicio", { mode: "string" }).notNull(),
  dataFim: date("data_fim", { mode: "string" }),
  cargaHoraria: numeric("carga_horaria", { mode: "number" }).notNull().default(0),
  status: text("status").notNull().default("planejado"), // planejado | em_andamento | concluido | cancelado
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTrainingSchema = createInsertSchema(trainingsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertTraining = z.infer<typeof insertTrainingSchema>;
export type Training = typeof trainingsTable.$inferSelect;

export const trainingParticipantsTable = pgTable("training_participants", {
  id: serial("id").primaryKey(),
  trainingId: integer("training_id")
    .notNull()
    .references(() => trainingsTable.id, { onDelete: "cascade" }),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employeesTable.id, { onDelete: "cascade" }),
  presenca: boolean("presenca").notNull().default(false),
  certificadoEmitido: boolean("certificado_emitido").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTrainingParticipantSchema = createInsertSchema(trainingParticipantsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertTrainingParticipant = z.infer<typeof insertTrainingParticipantSchema>;
export type TrainingParticipant = typeof trainingParticipantsTable.$inferSelect;

// Avaliação de desempenho
export const evaluationsTable = pgTable("evaluations", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employeesTable.id, { onDelete: "cascade" }),
  periodo: text("periodo").notNull(), // ex.: 2026-S1
  avaliadorNome: text("avaliador_nome"),
  notaProdutividade: numeric("nota_produtividade", { mode: "number" }).notNull(),
  notaQualidade: numeric("nota_qualidade", { mode: "number" }).notNull(),
  notaAssiduidade: numeric("nota_assiduidade", { mode: "number" }).notNull(),
  notaEquipe: numeric("nota_equipe", { mode: "number" }).notNull(),
  media: numeric("media", { mode: "number" }).notNull(),
  comentarios: text("comentarios"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertEvaluationSchema = createInsertSchema(evaluationsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertEvaluation = z.infer<typeof insertEvaluationSchema>;
export type Evaluation = typeof evaluationsTable.$inferSelect;
