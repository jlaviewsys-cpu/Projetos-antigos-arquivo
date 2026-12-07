import {
  pgTable,
  text,
  serial,
  integer,
  numeric,
  date,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { companiesTable } from "./companies";
import { departmentsTable } from "./departments";
import { positionsTable } from "./positions";

export const employeesTable = pgTable("employees", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id")
    .notNull()
    .references(() => companiesTable.id, { onDelete: "cascade" }),
  departmentId: integer("department_id").references(
    () => departmentsTable.id,
    { onDelete: "set null" },
  ),
  positionId: integer("position_id").references(() => positionsTable.id, {
    onDelete: "set null",
  }),

  // ── Dados pessoais ──────────────────────────────────────────────────
  nome: text("nome").notNull(),
  dataNascimento: date("data_nascimento", { mode: "string" }),
  sexo: text("sexo"),                      // M | F
  estadoCivil: text("estado_civil"),       // solteiro | casado | divorciado | viuvo | uniao_estavel | separado
  naturalidade: text("naturalidade"),      // Cidade/UF de nascimento
  nacionalidade: text("nacionalidade"),    // Brasileira, etc.
  escolaridade: text("escolaridade"),      // fundamental_incompleto ... pos_graduacao
  racaCor: text("raca_cor"),              // branca | preta | parda | amarela | indigena

  // ── Filiação ────────────────────────────────────────────────────────
  nomeMae: text("nome_mae"),
  nomePai: text("nome_pai"),

  // ── Documentação ────────────────────────────────────────────────────
  cpf: text("cpf").notNull(),
  rg: text("rg"),
  rgOrgaoExpedidor: text("rg_orgao_expedidor"),  // SSP-SP, etc.
  rgDataExpedicao: date("rg_data_expedicao", { mode: "string" }),
  pis: text("pis"),                        // PIS/PASEP/NIS
  ctps: text("ctps"),                      // Número CTPS
  ctpsSerie: text("ctps_serie"),
  ctpsUf: text("ctps_uf"),
  cnh: text("cnh"),                        // Número CNH
  cnhCategoria: text("cnh_categoria"),     // A | B | AB | C | D | E | ACC
  cnhValidade: date("cnh_validade", { mode: "string" }),
  tituloEleitor: text("titulo_eleitor"),
  zonaTitulo: text("zona_titulo"),
  secaoTitulo: text("secao_titulo"),
  certificadoMilitar: text("certificado_militar"),  // RA / número
  passaporte: text("passaporte"),

  // ── Contato ─────────────────────────────────────────────────────────
  email: text("email"),
  telefone: text("telefone"),

  // ── Endereço estruturado ─────────────────────────────────────────────
  cep: text("cep"),
  logradouro: text("logradouro"),
  numero: text("numero"),
  complemento: text("complemento"),
  bairro: text("bairro"),
  cidade: text("cidade"),
  estado: text("estado"),    // UF (2 chars)
  /** @deprecated usar campos estruturados acima */
  endereco: text("endereco"),

  // ── Vínculo empregatício ─────────────────────────────────────────────
  dataAdmissao: date("data_admissao", { mode: "string" }).notNull(),
  dataDemissao: date("data_demissao", { mode: "string" }),
  salario: numeric("salario", { mode: "number" }).notNull(),
  status: text("status").notNull().default("ativo"),
  tipoContrato: text("tipo_contrato").notNull().default("clt"),

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertEmployeeSchema = createInsertSchema(employeesTable).omit({
  id: true,
  createdAt: true,
});
export type InsertEmployee = z.infer<typeof insertEmployeeSchema>;
export type Employee = typeof employeesTable.$inferSelect;
