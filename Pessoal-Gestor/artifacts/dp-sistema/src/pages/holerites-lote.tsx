import { useMemo, useState } from "react";
import { useParams, Link } from "wouter";
import {
  useGetPayrollRun,
  useListPayslipsByRun,
  useGetCompany,
  getGetCompanyQueryKey,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/shared";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatCurrency, formatCNPJ, formatCompetencia } from "@/lib/utils";
import { Printer, ChevronLeft, FileText } from "lucide-react";

import type { Company, Payslip as Slip } from "@workspace/api-client-react";

function SlipCard({ slip, company, competencia }: { slip: Slip; company: Company; competencia: string }) {
  return (
    <div className="bg-white border-2 border-black p-8 text-black font-sans print:border print:p-4">
      {/* Cabeçalho Empresa */}
      <div className="grid grid-cols-4 border-b-2 border-black pb-4 mb-4">
        <div className="col-span-3">
          <h2 className="font-bold text-lg uppercase">{company.razaoSocial}</h2>
          <div className="text-sm">{company.endereco} - {company.cidade}/{company.estado}</div>
          <div className="text-sm font-mono">CNPJ: {formatCNPJ(company.cnpj)}</div>
        </div>
        <div className="col-span-1 text-right flex flex-col justify-between">
          <div className="font-bold border border-black px-2 py-1 text-sm bg-gray-100">Recibo de Pagamento de Salário</div>
          <div className="text-sm mt-2">Referência: <span className="font-bold">{formatCompetencia(competencia)}</span></div>
        </div>
      </div>

      {/* Cabeçalho Funcionário */}
      <div className="grid grid-cols-12 gap-2 mb-4 border border-black p-2">
        <div className="col-span-1 border-r border-black pr-2">
          <div className="text-[10px] text-gray-600">Código</div>
          <div className="font-mono font-bold">{slip.employeeId.toString().padStart(6, "0")}</div>
        </div>
        <div className="col-span-6 border-r border-black px-2">
          <div className="text-[10px] text-gray-600">Nome do Funcionário</div>
          <div className="font-bold uppercase">{slip.employeeNome}</div>
        </div>
        <div className="col-span-3 border-r border-black px-2">
          <div className="text-[10px] text-gray-600">Cargo</div>
          <div className="uppercase truncate text-sm">{slip.cargoNome}</div>
        </div>
        <div className="col-span-2 pl-2">
          <div className="text-[10px] text-gray-600">Departamento</div>
          <div className="uppercase truncate text-sm">{slip.departmentNome}</div>
        </div>
      </div>

      {/* Tabela de Lançamentos */}
      <div className="border border-black min-h-[240px] flex flex-col">
        <div className="grid grid-cols-12 border-b border-black bg-gray-100 font-bold text-xs text-center py-1">
          <div className="col-span-1 border-r border-black">Cód.</div>
          <div className="col-span-5 border-r border-black text-left pl-2">Descrição</div>
          <div className="col-span-2 border-r border-black">Referência</div>
          <div className="col-span-2 border-r border-black">Proventos</div>
          <div className="col-span-2">Descontos</div>
        </div>
        <div className="flex-1 p-1 text-sm font-mono">
          {slip.proventos.map((p: { descricao: string; valor: number }, i: number) => (
            <div key={`p-${i}`} className="grid grid-cols-12 mb-1">
              <div className="col-span-1 text-center text-gray-500">{(i + 1).toString().padStart(3, "0")}</div>
              <div className="col-span-5 pl-2 uppercase truncate">{p.descricao}</div>
              <div className="col-span-2 text-center">{i === 0 ? "30,00 d" : "-"}</div>
              <div className="col-span-2 text-right pr-2">{formatCurrency(p.valor).replace("R$", "")}</div>
              <div className="col-span-2 text-right pr-2"></div>
            </div>
          ))}
          {slip.descontos.map((d: { descricao: string; valor: number }, i: number) => (
            <div key={`d-${i}`} className="grid grid-cols-12 mb-1 text-red-800">
              <div className="col-span-1 text-center text-gray-500">{(i + 101).toString().padStart(3, "0")}</div>
              <div className="col-span-5 pl-2 uppercase truncate">{d.descricao}</div>
              <div className="col-span-2 text-center">-</div>
              <div className="col-span-2 text-right pr-2"></div>
              <div className="col-span-2 text-right pr-2">{formatCurrency(d.valor).replace("R$", "")}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Rodapé Totais */}
      <div className="grid grid-cols-12 border-x border-b border-black">
        <div className="col-span-8 p-2 border-r border-black">
          <div className="text-[10px] text-gray-600 mb-4">Mensagem</div>
          <div className="text-xs uppercase italic text-center w-full">** RECIBO DE PAGAMENTO **</div>
        </div>
        <div className="col-span-4">
          <div className="grid grid-cols-2 border-b border-black">
            <div className="p-1 border-r border-black text-center text-[10px] text-gray-600">Total de Vencimentos</div>
            <div className="p-1 text-center text-[10px] text-gray-600">Total de Descontos</div>
          </div>
          <div className="grid grid-cols-2 bg-gray-50 font-mono font-bold">
            <div className="p-2 border-r border-black text-right">{formatCurrency(slip.salarioBruto).replace("R$", "")}</div>
            <div className="p-2 text-right">{formatCurrency(slip.salarioBruto - slip.salarioLiquido).replace("R$", "")}</div>
          </div>
        </div>
      </div>

      {/* Valor Líquido */}
      <div className="grid grid-cols-12 border-x border-b border-black">
        <div className="col-span-8 p-2 border-r border-black flex justify-between items-end">
          <div className="text-[10px] text-gray-600">Declaro ter recebido a importância líquida discriminada neste recibo.</div>
          <div className="border-b border-black w-48 text-center text-[10px] text-gray-500 pb-1">Assinatura</div>
        </div>
        <div className="col-span-4 p-2 bg-gray-100 flex items-center justify-between">
          <span className="font-bold text-sm">Valor Líquido ➔</span>
          <span className="font-mono font-bold text-xl">{formatCurrency(slip.salarioLiquido)}</span>
        </div>
      </div>

      {/* Bases de Cálculo */}
      <div className="grid grid-cols-5 border-x border-b border-black divide-x divide-black text-[10px] text-center bg-gray-50">
        <div className="p-1"><div className="text-gray-600">Salário Base</div><div className="font-mono mt-1 font-bold">{formatCurrency(slip.salarioBase)}</div></div>
        <div className="p-1"><div className="text-gray-600">Base Cálc. INSS</div><div className="font-mono mt-1 font-bold">{formatCurrency(slip.baseInss)}</div></div>
        <div className="p-1"><div className="text-gray-600">Base Cálc. FGTS</div><div className="font-mono mt-1 font-bold">{formatCurrency(slip.salarioBruto)}</div></div>
        <div className="p-1"><div className="text-gray-600">FGTS do Mês</div><div className="font-mono mt-1 font-bold">{formatCurrency(slip.fgts)}</div></div>
        <div className="p-1"><div className="text-gray-600">Base Cálc. IRRF</div><div className="font-mono mt-1 font-bold">{formatCurrency(slip.baseIrrf)}</div></div>
      </div>
    </div>
  );
}

export default function HoleritesLote() {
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

  return (
    <>
      <style>{`
        @media print {
          nav, aside, header, .print-controls { display: none !important; }
          .slip-page { page-break-after: always; }
          .slip-page:last-child { page-break-after: avoid; }
        }
      `}</style>

      <div className="min-h-screen bg-muted/30 p-8 print:p-0 print:bg-white">
        <div className="print-controls print:hidden flex flex-wrap items-center justify-between gap-3 max-w-4xl mx-auto mb-6">
          <Button asChild variant="ghost">
            <Link href={`/folha/${runId}`}>
              <ChevronLeft className="mr-2 h-4 w-4" /> Voltar à Folha
            </Link>
          </Button>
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
            {run && (
              <span className="text-sm text-muted-foreground flex items-center gap-2">
                <FileText className="h-4 w-4" />
                <strong>{formatCompetencia(run.competencia)}</strong> — {filtered.length} holerite(s)
              </span>
            )}
            <Button onClick={() => window.print()} disabled={isLoading || !filtered.length}>
              <Printer className="mr-2 h-4 w-4" /> Imprimir Todos
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="max-w-4xl mx-auto space-y-6">
            {Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-[420px] w-full" />)}
          </div>
        ) : !filtered.length ? (
          <div className="max-w-4xl mx-auto flex flex-col items-center justify-center py-24 text-muted-foreground gap-3">
            <FileText className="h-10 w-10 opacity-30" />
            <p className="text-sm">Nenhum holerite encontrado para esta seleção.</p>
          </div>
        ) : (
          <div className="max-w-4xl mx-auto space-y-10 print:space-y-0">
            {filtered.map(slip => (
              <div key={slip.id} className="slip-page">
                <SlipCard slip={slip} company={company!} competencia={run!.competencia} />
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
