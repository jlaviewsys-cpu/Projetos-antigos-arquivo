import { pgTable, text, serial, integer, numeric, date, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { employeesTable } from "./employees";

export const timeEntriesTable = pgTable("time_entries", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employeesTable.id, { onDelete: "cascade" }),
  data: date("data", { mode: "string" }).notNull(),
  entrada: text("entrada"),        // HH:MM
  saidaAlmoco: text("saida_almoco"),
  voltaAlmoco: text("volta_almoco"),
  saida: text("saida"),
  horasTrabalhadas: numeric("horas_trabalhadas", { mode: "number" }),
  origem: text("origem").notNull().default("manual"), // manual | rep (REP DIXI - IREP BIO i4)
  observacao: text("observacao"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertTimeEntrySchema = createInsertSchema(timeEntriesTable).omit({
  id: true,
  createdAt: true,
});
export type InsertTimeEntry = z.infer<typeof insertTimeEntrySchema>;
export type TimeEntry = typeof timeEntriesTable.$inferSelect;
