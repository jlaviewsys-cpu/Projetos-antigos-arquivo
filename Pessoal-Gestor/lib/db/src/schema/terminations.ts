import {
  pgTable,
  text,
  serial,
  integer,
  numeric,
  date,
  timestamp,
  boolean,
} from "drizzle-orm/pg-core";
import { companiesTable } from "./companies";
import { employeesTable } from "./employees";

export const terminationsTable = pgTable("terminations", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employeesTable.id, { onDelete: "cascade" }),
  employeeNome: text("employee_nome").notNull(),
  companyId: integer("company_id")
    .notNull()
    .references(() => companiesTable.id, { onDelete: "cascade" }),
  dataDemissao: date("data_demissao", { mode: "string" }).notNull(),
  motivo: text("motivo").notNull(),
  avisoPrevio: text("aviso_previo").notNull(),
  diasAvisoPrevio: integer("dias_aviso_previo").notNull(),
  saldoSalario: numeric("saldo_salario", { mode: "number" }).notNull(),
  avisoPrevioValor: numeric("aviso_previo_valor", { mode: "number" }).notNull(),
  decimoTerceiroProporcional: numeric("decimo_terceiro_proporcional", {
    mode: "number",
  }).notNull(),
  feriasProporcionais: numeric("ferias_proporcionais", {
    mode: "number",
  }).notNull(),
  tercoFerias: numeric("terco_ferias", { mode: "number" }).notNull(),
  feriasVencidas: numeric("ferias_vencidas", { mode: "number" }).notNull(),
  tercoFeriasVencidas: numeric("terco_ferias_vencidas", {
    mode: "number",
  }).notNull(),
  totalProventos: numeric("total_proventos", { mode: "number" }).notNull(),
  totalInss: numeric("total_inss", { mode: "number" }).notNull(),
  totalIrrf: numeric("total_irrf", { mode: "number" }).notNull(),
  totalDescontos: numeric("total_descontos", { mode: "number" }).notNull(),
  totalLiquido: numeric("total_liquido", { mode: "number" }).notNull(),
  fgtsBaseEstimado: numeric("fgts_base_estimado", { mode: "number" }).notNull(),
  multaFgts: numeric("multa_fgts", { mode: "number" }).notNull(),
  seguroDesempregoElegivel: boolean("seguro_desemprego_elegivel").notNull().default(false),
  seguroDesempregoParcelas: integer("seguro_desemprego_parcelas"),
  seguroDesempregoValorParcela: numeric("seguro_desemprego_valor_parcela", {
    mode: "number",
  }),
  guiaSeguroDesempregoId: integer("guia_seguro_desemprego_id"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Termination = typeof terminationsTable.$inferSelect;
