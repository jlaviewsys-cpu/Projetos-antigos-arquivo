import {
  pgTable,
  text,
  serial,
  integer,
  numeric,
  timestamp,
  jsonb,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { companiesTable } from "./companies";
import { employeesTable } from "./employees";

export const payrollRunsTable = pgTable("payroll_runs", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .notNull()
    .references(() => companiesTable.id, { onDelete: "cascade" }),
  competencia: text("competencia").notNull(),
  status: text("status").notNull().default("aberta"),
  dataFechamento: timestamp("data_fechamento", { withTimezone: true }),
  totalProventos: numeric("total_proventos", { mode: "number" }),
  totalDescontos: numeric("total_descontos", { mode: "number" }),
  totalLiquido: numeric("total_liquido", { mode: "number" }),
  totalFgts: numeric("total_fgts", { mode: "number" }),
  totalInss: numeric("total_inss", { mode: "number" }),
  totalIrrf: numeric("total_irrf", { mode: "number" }),
  totalFuncionarios: integer("total_funcionarios"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertPayrollRunSchema = createInsertSchema(
  payrollRunsTable,
).omit({
  id: true,
  createdAt: true,
  status: true,
  dataFechamento: true,
  totalProventos: true,
  totalDescontos: true,
  totalLiquido: true,
  totalFgts: true,
  totalInss: true,
  totalIrrf: true,
  totalFuncionarios: true,
});
export type InsertPayrollRun = z.infer<typeof insertPayrollRunSchema>;
export type PayrollRun = typeof payrollRunsTable.$inferSelect;

export const payslipsTable = pgTable("payslips", {
  id: serial("id").primaryKey(),
  payrollRunId: integer("payroll_run_id")
    .notNull()
    .references(() => payrollRunsTable.id, { onDelete: "cascade" }),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employeesTable.id, { onDelete: "cascade" }),
  employeeNome: text("employee_nome").notNull(),
  departmentNome: text("department_nome"),
  cargoNome: text("cargo_nome"),
  competencia: text("competencia").notNull(),
  salarioBase: numeric("salario_base", { mode: "number" }).notNull(),
  proventos: jsonb("proventos").notNull().$type<{ descricao: string; valor: number }[]>(),
  descontos: jsonb("descontos").notNull().$type<{ descricao: string; valor: number }[]>(),
  baseInss: numeric("base_inss", { mode: "number" }).notNull(),
  valorInss: numeric("valor_inss", { mode: "number" }).notNull(),
  baseIrrf: numeric("base_irrf", { mode: "number" }).notNull(),
  valorIrrf: numeric("valor_irrf", { mode: "number" }).notNull(),
  fgts: numeric("fgts", { mode: "number" }).notNull(),
  salarioBruto: numeric("salario_bruto", { mode: "number" }).notNull(),
  salarioLiquido: numeric("salario_liquido", { mode: "number" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Payslip = typeof payslipsTable.$inferSelect;
