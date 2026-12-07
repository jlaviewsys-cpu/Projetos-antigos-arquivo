import { useMemo, useState } from "react";
import { useParams, Link } from "wouter";
import {
  useGetPayrollRun,
  useListPayslipsByRun,
  useGetCompany,
  getGetCompanyQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Skeleton, PageHeader } from "@/components/shared";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { formatCurrency, formatCNPJ, formatCompetencia } from "@/lib/utils";
import { Printer, ChevronLeft, FileText, Receipt } from "lucide-react";

import type { Company, Payslip as Slip, PayrollRun as Run } from "@workspace/api-client-react";

const fmt = (v: number) => formatCurrency(v).replace("R$", "").trim();

function groupByDept(slips: Slip[]) {
  const map = new Map<string, Slip[]>();
  for (const s of slips) {
    const key = s.departmentNome || "Sem departamento";
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(s);
  }
  return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
}

function totalDescontos(s: Slip) {
  return s.salarioBruto - s.salarioLiquido;
}

function ReportHeader({ company, run, titulo }: { company: Company; run: Run; titulo: string }) {
  return (
    <div className="border-b-2 border-black pb-3 mb-4 flex justify-between items-start">
      <div>
        <h2 className="font-bold text-base uppercase">{company.razaoSocial}</h2>
        <div className="text-xs">{company.endereco} - {company.cidade}/{company.estado}</div>
        <div className="text-xs font-mono">CNPJ: {formatCNPJ(company.cnpj)}</div>
      </div>
      <div className="text-right">
        <div className="font-bold text-sm uppercase border border-black px-3 py-1 bg-gray-100">{titulo}</div>
        <div className="text-xs mt-1">Competência: <strong>{formatCompetencia(run.competencia)}</strong></div>
        <div className="text-xs">Situação: <strong className="uppercase">{run.status}</strong></div>
      </div>
    </div>
  );
}

/* ============ 1. FOLHA ANALÍTICA ============ */
function FolhaAnalitica({ slips, company, run }: { slips: Slip[]; company: Company; run: Run }) {
  const grupos = groupByDept(slips);
  return (
    <div className="report bg-white text-black p-6 border font-sans text-sm">
      <ReportHeader company={company} run={run} titulo="Folha Analítica" />
      {grupos.map(([dept, list]) => {
        const tBruto = list.reduce((a, s) => a + s.salarioBruto, 0);
        const tDesc = list.reduce((a, s) => a + totalDescontos(s), 0);
        const tLiq = list.reduce((a, s) => a + s.salarioLiquido, 0);
        return (
          <div key={dept} className="mb-6 break-inside-avoid">
            <div className="font-bold uppercase bg-gray-100 border border-black px-2 py-1 text-xs">Departamento: {dept} ({list.length} func.)</div>
            {list.map(s => (
              <div key={s.id} className="border-x border-b border-black">
                <div className="flex justify-between px-2 py-1 bg-gray-50 text-xs font-bold uppercase">
                  <span>{s.employeeId.toString().padStart(6, "0")} — {s.employeeNome}</span>
                  <span>{s.cargoNome}</span>
                </div>
                <table className="w-full text-xs font-mono">
                  <thead>
                    <tr className="border-b border-gray-300 text-gray-600">
                      <th className="text-left pl-4 py-0.5 font-normal">Evento</th>
                      <th className="text-right font-normal w-28">Proventos</th>
                      <th className="text-right font-normal w-28 pr-2">Descontos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {s.proventos.map((p: { descricao: string; valor: number }, i: number) => (
                      <tr key={`p${i}`}><td className="pl-4 uppercase">{p.descricao}</td><td className="text-right">{fmt(p.valor)}</td><td></td></tr>
                    ))}
                    {s.descontos.map((d: { descricao: string; valor: number }, i: number) => (
                      <tr key={`d${i}`} className="text-red-800"><td className="pl-4 uppercase">{d.descricao}</td><td></td><td className="text-right pr-2">{fmt(d.valor)}</td></tr>
                    ))}
                    <tr className="border-t border-black font-bold">
                      <td className="pl-4">TOTAIS / LÍQUIDO: {formatCurrency(s.salarioLiquido)}</td>
                      <td className="text-right">{fmt(s.salarioBruto)}</td>
                      <td className="text-right pr-2">{fmt(totalDescontos(s))}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ))}
            <div className="border-x border-b border-black bg-gray-100 flex justify-between px-2 py-1 text-xs font-bold font-mono">
              <span className="uppercase">Total {dept}</span>
              <span>Proventos: {fmt(tBruto)} | Descontos: {fmt(tDesc)} | Líquido: {formatCurrency(tLiq)}</span>
            </div>
          </div>
        );
      })}
      <TotaisGerais slips={slips} />
    </div>
  );
}

/* ============ 2. FOLHA SINTÉTICA ============ */
function FolhaSintetica({ slips, company, run }: { slips: Slip[]; company: Company; run: Run }) {
  const grupos = groupByDept(slips);
  return (
    <div className="report bg-white text-black p-6 border font-sans text-sm">
      <ReportHeader company={company} run={run} titulo="Folha Sintética" />
      {grupos.map(([dept, list]) => (
        <div key={dept} className="mb-4 break-inside-avoid">
          <div className="font-bold uppercase bg-gray-100 border border-black px-2 py-1 text-xs">Departamento: {dept}</div>
          <table className="w-full text-xs font-mono border-x border-b border-black">
            <thead>
              <tr className="border-b border-black bg-gray-50 text-gray-700">
                <th className="text-left pl-2 py-1">Funcionário</th>
                <th className="text-left">Cargo</th>
                <th className="text-right">Proventos</th>
                <th className="text-right">INSS</th>
                <th className="text-right">IRRF</th>
                <th className="text-right">Outros Desc.</th>
                <th className="text-right">FGTS</th>
                <th className="text-right pr-2">Líquido</th>
              </tr>
            </thead>
            <tbody>
              {list.map(s => (
                <tr key={s.id} className="border-b border-gray-200">
                  <td className="pl-2 py-0.5 uppercase">{s.employeeNome}</td>
                  <td className="uppercase">{s.cargoNome}</td>
                  <td className="text-right">{fmt(s.salarioBruto)}</td>
                  <td className="text-right">{fmt(s.valorInss)}</td>
                  <td className="text-right">{fmt(s.valorIrrf)}</td>
                  <td className="text-right">{fmt(totalDescontos(s) - s.valorInss - s.valorIrrf)}</td>
                  <td className="text-right">{fmt(s.fgts)}</td>
                  <td className="text-right pr-2 font-bold">{fmt(s.salarioLiquido)}</td>
                </tr>
              ))}
              <tr className="font-bold bg-gray-100 border-t border-black">
                <td className="pl-2 py-1" colSpan={2}>TOTAL ({list.length} func.)</td>
                <td className="text-right">{fmt(list.reduce((a, s) => a + s.salarioBruto, 0))}</td>
                <td className="text-right">{fmt(list.reduce((a, s) => a + s.valorInss, 0))}</td>
                <td className="text-right">{fmt(list.reduce((a, s) => a + s.valorIrrf, 0))}</td>
                <td className="text-right">{fmt(list.reduce((a, s) => a + totalDescontos(s) - s.valorInss - s.valorIrrf, 0))}</td>
                <td className="text-right">{fmt(list.reduce((a, s) => a + s.fgts, 0))}</td>
                <td className="text-right pr-2">{fmt(list.reduce((a, s) => a + s.salarioLiquido, 0))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      ))}
      <TotaisGerais slips={slips} />
    </div>
  );
}

/* ============ 3. LÍQUIDO DA FOLHA (relação bancária) ============ */
function LiquidoFolha({ slips, company, run }: { slips: Slip[]; company: Company; run: Run }) {
  const grupos = groupByDept(slips);
  return (
    <div className="report bg-white text-black p-6 border font-sans text-sm">
      <ReportHeader company={company} run={run} titulo="Líquido da Folha — Relação Bancária" />
      {grupos.map(([dept, list]) => (
        <div key={dept} className="mb-4 break-inside-avoid">
          <div className="font-bold uppercase bg-gray-100 border border-black px-2 py-1 text-xs">Departamento: {dept}</div>
          <table className="w-full text-xs font-mono border-x border-b border-black">
            <thead>
              <tr className="border-b border-black bg-gray-50 text-gray-700">
                <th className="text-left pl-2 py-1 w-20">Código</th>
                <th className="text-left">Funcionário</th>
                <th className="text-right pr-2 w-40">Líquido a Creditar</th>
              </tr>
            </thead>
            <tbody>
              {list.map(s => (
                <tr key={s.id} className="border-b border-gray-200">
                  <td className="pl-2 py-0.5">{s.employeeId.toString().padStart(6, "0")}</td>
                  <td className="uppercase">{s.employeeNome}</td>
                  <td className="text-right pr-2 font-bold">{formatCurrency(s.salarioLiquido)}</td>
                </tr>
              ))}
              <tr className="font-bold bg-gray-100 border-t border-black">
                <td className="pl-2 py-1" colSpan={2}>TOTAL {dept}</td>
                <td className="text-right pr-2">{formatCurrency(list.reduce((a, s) => a + s.salarioLiquido, 0))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      ))}
      <div className="border-2 border-black bg-gray-100 flex justify-between px-3 py-2 font-bold font-mono">
        <span>TOTAL GERAL A CREDITAR ({slips.length} funcionários)</span>
        <span className="text-lg">{formatCurrency(slips.reduce((a, s) => a + s.salarioLiquido, 0))}</span>
      </div>
    </div>
  );
}

/* ============ 4. RESUMO DA FOLHA ============ */
function TotaisGerais({ slips }: { slips: Slip[] }) {
  const t = {
    bruto: slips.reduce((a, s) => a + s.salarioBruto, 0),
    desc: slips.reduce((a, s) => a + totalDescontos(s), 0),
    liq: slips.reduce((a, s) => a + s.salarioLiquido, 0),
  };
  return (
    <div className="border-2 border-black bg-gray-100 grid grid-cols-3 divide-x divide-black font-mono font-bold text-center text-sm">
      <div className="p-2"><div className="text-[10px] font-sans text-gray-600">TOTAL PROVENTOS</div>{formatCurrency(t.bruto)}</div>
      <div className="p-2"><div className="text-[10px] font-sans text-gray-600">TOTAL DESCONTOS</div>{formatCurrency(t.desc)}</div>
      <div className="p-2"><div className="text-[10px] font-sans text-gray-600">TOTAL LÍQUIDO</div>{formatCurrency(t.liq)}</div>
    </div>
  );
}

function ResumoFolha({ slips, company, run }: { slips: Slip[]; company: Company; run: Run }) {
  const grupos = groupByDept(slips);
  const tot = {
    base: slips.reduce((a, s) => a + s.salarioBase, 0),
    bruto: slips.reduce((a, s) => a + s.salarioBruto, 0),
    inss: slips.reduce((a, s) => a + s.valorInss, 0),
    irrf: slips.reduce((a, s) => a + s.valorIrrf, 0),
    fgts: slips.reduce((a, s) => a + s.fgts, 0),
    desc: slips.reduce((a, s) => a + totalDescontos(s), 0),
    liq: slips.reduce((a, s) => a + s.salarioLiquido, 0),
    baseInss: slips.reduce((a, s) => a + s.baseInss, 0),
    baseIrrf: slips.reduce((a, s) => a + s.baseIrrf, 0),
  };
  return (
    <div className="report bg-white text-black p-6 border font-sans text-sm">
      <ReportHeader company={company} run={run} titulo="Resumo da Folha" />
      <div className="font-bold uppercase bg-gray-100 border border-black px-2 py-1 text-xs">Resumo por Departamento</div>
      <table className="w-full text-xs font-mono border-x border-b border-black mb-6">
        <thead>
          <tr className="border-b border-black bg-gray-50 text-gray-700">
            <th className="text-left pl-2 py-1">Departamento</th>
            <th className="text-right">Func.</th>
            <th className="text-right">Proventos</th>
            <th className="text-right">Descontos</th>
            <th className="text-right">FGTS</th>
            <th className="text-right pr-2">Líquido</th>
          </tr>
        </thead>
        <tbody>
          {grupos.map(([dept, list]) => (
            <tr key={dept} className="border-b border-gray-200">
              <td className="pl-2 py-0.5 uppercase">{dept}</td>
              <td className="text-right">{list.length}</td>
              <td className="text-right">{fmt(list.reduce((a, s) => a + s.salarioBruto, 0))}</td>
              <td className="text-right">{fmt(list.reduce((a, s) => a + totalDescontos(s), 0))}</td>
              <td className="text-right">{fmt(list.reduce((a, s) => a + s.fgts, 0))}</td>
              <td className="text-right pr-2 font-bold">{fmt(list.reduce((a, s) => a + s.salarioLiquido, 0))}</td>
            </tr>
          ))}
          <tr className="font-bold bg-gray-100 border-t border-black">
            <td className="pl-2 py-1">TOTAL GERAL</td>
            <td className="text-right">{slips.length}</td>
            <td className="text-right">{fmt(tot.bruto)}</td>
            <td className="text-right">{fmt(tot.desc)}</td>
            <td className="text-right">{fmt(tot.fgts)}</td>
            <td className="text-right pr-2">{fmt(tot.liq)}</td>
          </tr>
        </tbody>
      </table>

      <div className="font-bold uppercase bg-gray-100 border border-black px-2 py-1 text-xs">Encargos e Bases de Cálculo</div>
      <table className="w-full text-xs font-mono border-x border-b border-black mb-6">
        <tbody>
          <tr className="border-b border-gray-200"><td className="pl-2 py-1">Base de Cálculo INSS</td><td className="text-right pr-2">{formatCurrency(tot.baseInss)}</td></tr>
          <tr className="border-b border-gray-200"><td className="pl-2 py-1">INSS Retido dos Segurados</td><td className="text-right pr-2">{formatCurrency(tot.inss)}</td></tr>
          <tr className="border-b border-gray-200"><td className="pl-2 py-1">Base de Cálculo IRRF</td><td className="text-right pr-2">{formatCurrency(tot.baseIrrf)}</td></tr>
          <tr className="border-b border-gray-200"><td className="pl-2 py-1">IRRF Retido</td><td className="text-right pr-2">{formatCurrency(tot.irrf)}</td></tr>
          <tr className="border-b border-gray-200"><td className="pl-2 py-1">FGTS a Recolher (8%)</td><td className="text-right pr-2">{formatCurrency(tot.fgts)}</td></tr>
        </tbody>
      </table>
      <TotaisGerais slips={slips} />
    </div>
  );
}

/* ============ 5. FGTS DIGITAL ============ */
function RelatorioFgts({ slips, company, run }: { slips: Slip[]; company: Company; run: Run }) {
  const grupos = groupByDept(slips);
  const totFgts = slips.reduce((a, s) => a + s.fgts, 0);
  return (
    <div className="report bg-white text-black p-6 border font-sans text-sm">
      <ReportHeader company={company} run={run} titulo="FGTS Digital — Relatório de Recolhimento" />
      {grupos.map(([dept, list]) => (
        <div key={dept} className="mb-4 break-inside-avoid">
          <div className="font-bold uppercase bg-gray-100 border border-black px-2 py-1 text-xs">Departamento: {dept}</div>
          <table className="w-full text-xs font-mono border-x border-b border-black">
            <thead>
              <tr className="border-b border-black bg-gray-50 text-gray-700">
                <th className="text-left pl-2 py-1">Funcionário</th>
                <th className="text-right">Remuneração (Base FGTS)</th>
                <th className="text-right">Alíquota</th>
                <th className="text-right pr-2">FGTS do Mês</th>
              </tr>
            </thead>
            <tbody>
              {list.map(s => (
                <tr key={s.id} className="border-b border-gray-200">
                  <td className="pl-2 py-0.5 uppercase">{s.employeeNome}</td>
                  <td className="text-right">{fmt(s.salarioBruto)}</td>
                  <td className="text-right">8%</td>
                  <td className="text-right pr-2 font-bold">{fmt(s.fgts)}</td>
                </tr>
              ))}
              <tr className="font-bold bg-gray-100 border-t border-black">
                <td className="pl-2 py-1">TOTAL {dept}</td>
                <td className="text-right">{fmt(list.reduce((a, s) => a + s.salarioBruto, 0))}</td>
                <td></td>
                <td className="text-right pr-2">{fmt(list.reduce((a, s) => a + s.fgts, 0))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      ))}
      <div className="border-2 border-black bg-gray-100 flex justify-between px-3 py-2 font-bold font-mono">
        <span>TOTAL FGTS A RECOLHER — Competência {formatCompetencia(run.competencia)}</span>
        <span className="text-lg">{formatCurrency(totFgts)}</span>
      </div>
      <p className="text-[10px] text-gray-500 mt-2">
        Valores apurados a partir da folha de pagamento. A guia oficial deve ser emitida no portal FGTS Digital.
      </p>
    </div>
  );
}

/* ============ 6. DCTFWEB — RECIBO E DECLARAÇÃO COMPLETA ============ */
function RelatorioDctfweb({ slips, company, run }: { slips: Slip[]; company: Company; run: Run }) {
  const inss = slips.reduce((a, s) => a + s.valorInss, 0);
  const irrf = slips.reduce((a, s) => a + s.valorIrrf, 0);
  const baseInss = slips.reduce((a, s) => a + s.baseInss, 0);
  const baseIrrf = slips.reduce((a, s) => a + s.baseIrrf, 0);
  const total = inss + irrf;
  const numeroRecibo = `DW${run.competencia.replace("-", "")}${String(run.id).padStart(6, "0")}`;

  return (
    <div className="space-y-8">
      {/* Recibo */}
      <div className="report bg-white text-black p-6 border font-sans text-sm">
        <ReportHeader company={company} run={run} titulo="DCTFWeb — Recibo de Entrega" />
        <div className="border-2 border-black p-4 space-y-2 font-mono text-xs">
          <div className="flex justify-between"><span>Número do Recibo:</span><strong>{numeroRecibo}</strong></div>
          <div className="flex justify-between"><span>Contribuinte:</span><strong className="uppercase">{company.razaoSocial}</strong></div>
          <div className="flex justify-between"><span>CNPJ:</span><strong>{formatCNPJ(company.cnpj)}</strong></div>
          <div className="flex justify-between"><span>Período de Apuração:</span><strong>{formatCompetencia(run.competencia)}</strong></div>
          <div className="flex justify-between"><span>Categoria:</span><strong>DCTFWeb Geral Mensal</strong></div>
          <div className="flex justify-between border-t border-black pt-2 mt-2"><span>Total de Débitos Apurados:</span><strong className="text-base">{formatCurrency(total)}</strong></div>
        </div>
        <p className="text-[10px] text-gray-500 mt-2">
          Recibo gerado a partir dos dados apurados na folha. A transmissão oficial ocorre no portal e-CAC/DCTFWeb.
        </p>
      </div>

      {/* Declaração completa */}
      <div className="report bg-white text-black p-6 border font-sans text-sm">
        <ReportHeader company={company} run={run} titulo="DCTFWeb — Declaração Completa" />
        <div className="font-bold uppercase bg-gray-100 border border-black px-2 py-1 text-xs">Débitos Apurados</div>
        <table className="w-full text-xs font-mono border-x border-b border-black mb-4">
          <thead>
            <tr className="border-b border-black bg-gray-50 text-gray-700">
              <th className="text-left pl-2 py-1">Tributo</th>
              <th className="text-right">Base de Cálculo</th>
              <th className="text-right pr-2">Valor do Débito</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-gray-200">
              <td className="pl-2 py-1">Contribuição Previdenciária — Segurados (INSS retido)</td>
              <td className="text-right">{fmt(baseInss)}</td>
              <td className="text-right pr-2">{fmt(inss)}</td>
            </tr>
            <tr className="border-b border-gray-200">
              <td className="pl-2 py-1">IRRF — Rendimentos do Trabalho Assalariado</td>
              <td className="text-right">{fmt(baseIrrf)}</td>
              <td className="text-right pr-2">{fmt(irrf)}</td>
            </tr>
            <tr className="font-bold bg-gray-100 border-t border-black">
              <td className="pl-2 py-1">TOTAL DE DÉBITOS</td>
              <td></td>
              <td className="text-right pr-2">{fmt(total)}</td>
            </tr>
          </tbody>
        </table>

        <div className="font-bold uppercase bg-gray-100 border border-black px-2 py-1 text-xs">Detalhamento por Departamento</div>
        {groupByDept(slips).map(([dept, list]) => (
          <table key={dept} className="w-full text-xs font-mono border-x border-b border-black mb-2 break-inside-avoid">
            <thead>
              <tr className="border-b border-black bg-gray-100">
                <th className="text-left pl-2 py-1 uppercase font-bold" colSpan={5}>Departamento: {dept} ({list.length} func.)</th>
              </tr>
              <tr className="border-b border-black bg-gray-50 text-gray-700">
                <th className="text-left pl-2 py-1">Funcionário</th>
                <th className="text-right">Base INSS</th>
                <th className="text-right">INSS</th>
                <th className="text-right">Base IRRF</th>
                <th className="text-right pr-2">IRRF</th>
              </tr>
            </thead>
            <tbody>
              {list.map(s => (
                <tr key={s.id} className="border-b border-gray-200">
                  <td className="pl-2 py-0.5 uppercase">{s.employeeNome}</td>
                  <td className="text-right">{fmt(s.baseInss)}</td>
                  <td className="text-right">{fmt(s.valorInss)}</td>
                  <td className="text-right">{fmt(s.baseIrrf)}</td>
                  <td className="text-right pr-2">{fmt(s.valorIrrf)}</td>
                </tr>
              ))}
              <tr className="font-bold bg-gray-100 border-t border-black">
                <td className="pl-2 py-1">TOTAL {dept}</td>
                <td className="text-right">{fmt(list.reduce((a, s) => a + s.baseInss, 0))}</td>
                <td className="text-right">{fmt(list.reduce((a, s) => a + s.valorInss, 0))}</td>
                <td className="text-right">{fmt(list.reduce((a, s) => a + s.baseIrrf, 0))}</td>
                <td className="text-right pr-2">{fmt(list.reduce((a, s) => a + s.valorIrrf, 0))}</td>
              </tr>
            </tbody>
          </table>
        ))}
        <div className="border-2 border-black bg-gray-100 flex justify-between px-3 py-2 font-bold font-mono text-xs">
          <span>TOTAL GERAL — Base INSS: {fmt(baseInss)} | INSS: {fmt(inss)} | Base IRRF: {fmt(baseIrrf)} | IRRF: {fmt(irrf)}</span>
          <span>TOTAL DÉBITOS: {formatCurrency(total)}</span>
        </div>
      </div>
    </div>
  );
}

/* ============ PÁGINA ============ */
export default function FolhaRelatorios() {
  const { id } = useParams();
  const runId = Number(id);
  const [departamento, setDepartamento] = useState<string>("todos");

  const { data: run, isLoading: isRunLoading } = useGetPayrollRun(runId);
  const { data: payslips, isLoading: isPayslipsLoading } = useListPayslipsByRun(runId);
  const { data: company, isLoading: isCompanyLoading } = useGetCompany(
    run?.companyId || 0,
    { query: { enabled: !!run?.companyId, queryKey: getGetCompanyQueryKey(run?.companyId || 0) } }
  );

  const isLoading = isRunLoading || isPayslipsLoading || isCompanyLoading;

  const departamentos = useMemo(() => {
    const set = new Set((payslips || []).map(s => s.departmentNome || "Sem departamento"));
    return Array.from(set).sort();
  }, [payslips]);

  const filtered = useMemo(() => {
    if (!payslips) return [];
    if (departamento === "todos") return payslips;
    return payslips.filter(s => (s.departmentNome || "Sem departamento") === departamento);
  }, [payslips, departamento]);

  if (isLoading) {
    return <div className="p-8 max-w-5xl mx-auto space-y-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-96 w-full" /></div>;
  }

  if (!run || !company) return <div className="p-8">Folha não encontrada</div>;

  return (
    <>
      <style>{`
        @media print {
          nav, aside, header, .print-controls, [role="tablist"] { display: none !important; }
          .report { border: none !important; padding: 0 !important; }
        }
      `}</style>

      <div className="p-8 space-y-6 max-w-5xl mx-auto print:p-0">
        <div className="print-controls print:hidden space-y-4">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem><BreadcrumbLink href="/folha">Folhas</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink href={`/folha/${runId}`}>{formatCompetencia(run.competencia)}</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage>Relatórios</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>

          <PageHeader
            title={`Relatórios da Folha — ${formatCompetencia(run.competencia)}`}
            description="Folha analítica, sintética, líquido, resumo, FGTS Digital e DCTFWeb"
            actions={
              <div className="flex items-center gap-3">
                <Select value={departamento} onValueChange={setDepartamento}>
                  <SelectTrigger className="w-[220px]">
                    <SelectValue placeholder="Departamento" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos os departamentos</SelectItem>
                    {departamentos.map(d => (
                      <SelectItem key={d} value={d}>{d}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button asChild variant="outline">
                  <Link href={`/folha/${runId}/holerites`}>
                    <Receipt className="mr-2 h-4 w-4" /> Holerites em Lote
                  </Link>
                </Button>
                <Button onClick={() => window.print()}>
                  <Printer className="mr-2 h-4 w-4" /> Imprimir
                </Button>
              </div>
            }
          />
        </div>

        {!filtered.length ? (
          <div className="flex flex-col items-center justify-center py-24 text-muted-foreground gap-3">
            <FileText className="h-10 w-10 opacity-30" />
            <p className="text-sm">Nenhum holerite nesta folha para a seleção atual.</p>
          </div>
        ) : (
          <Tabs defaultValue="analitica">
            <TabsList className="print:hidden flex-wrap h-auto">
              <TabsTrigger value="analitica">Folha Analítica</TabsTrigger>
              <TabsTrigger value="sintetica">Folha Sintética</TabsTrigger>
              <TabsTrigger value="liquido">Líquido da Folha</TabsTrigger>
              <TabsTrigger value="resumo">Resumo</TabsTrigger>
              <TabsTrigger value="fgts">FGTS Digital</TabsTrigger>
              <TabsTrigger value="dctfweb">DCTFWeb</TabsTrigger>
            </TabsList>
            <TabsContent value="analitica"><FolhaAnalitica slips={filtered} company={company} run={run} /></TabsContent>
            <TabsContent value="sintetica"><FolhaSintetica slips={filtered} company={company} run={run} /></TabsContent>
            <TabsContent value="liquido"><LiquidoFolha slips={filtered} company={company} run={run} /></TabsContent>
            <TabsContent value="resumo"><ResumoFolha slips={filtered} company={company} run={run} /></TabsContent>
            <TabsContent value="fgts"><RelatorioFgts slips={filtered} company={company} run={run} /></TabsContent>
            <TabsContent value="dctfweb"><RelatorioDctfweb slips={filtered} company={company} run={run} /></TabsContent>
          </Tabs>
        )}

        <div className="print:hidden">
          <Button asChild variant="ghost">
            <Link href={`/folha/${runId}`}>
              <ChevronLeft className="mr-2 h-4 w-4" /> Voltar à Folha
            </Link>
          </Button>
        </div>
      </div>
    </>
  );
}
