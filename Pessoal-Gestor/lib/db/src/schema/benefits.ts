import { pgTable, text, serial, integer, numeric, boolean, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { employeesTable } from "./employees";

export const employeeBenefitsTable = pgTable("employee_benefits", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employeesTable.id, { onDelete: "cascade" }),
  tipo: text("tipo").notNull(), // va | vr | vt | saude | odonto | seguro_vida | outros
  descricao: text("descricao"),
  valor: numeric("valor", { mode: "number" }).notNull(),
  descontoFuncionario: numeric("desconto_funcionario", { mode: "number" }).notNull().default(0),
  ativo: boolean("ativo").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertEmployeeBenefitSchema = createInsertSchema(employeeBenefitsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertEmployeeBenefit = z.infer<typeof insertEmployeeBenefitSchema>;
export type EmployeeBenefit = typeof employeeBenefitsTable.$inferSelect;
