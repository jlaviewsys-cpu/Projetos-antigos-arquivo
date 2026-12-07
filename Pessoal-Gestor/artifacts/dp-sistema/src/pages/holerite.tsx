import { useParams, Link } from "wouter";
import { useGetPayslip, useGetCompany, useGetPayrollRun, getGetCompanyQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/shared";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { formatCurrency, formatCNPJ, formatCompetencia } from "@/lib/utils";
import { Printer, ChevronLeft } from "lucide-react";

export default function Holerite() {
  const { id, holeriteId } = useParams();
  const runId = Number(id);
  const slipId = Number(holeriteId);

  const { data: run } = useGetPayrollRun(runId);
  const { data: slip, isLoading } = useGetPayslip(slipId);
  const { data: company } = useGetCompany(run?.companyId || 0, { query: { enabled: !!run?.companyId, queryKey: getGetCompanyQueryKey(run?.companyId || 0) }});

  if (isLoading) {
    return <div className="p-8 max-w-4xl mx-auto"><Skeleton className="h-96 w-full" /></div>;
  }

  if (!slip || !company || !run) return null;

  return (
    <div className="p-8 space-y-6 max-w-4xl mx-auto bg-muted/20 min-h-full">
      <Breadcrumb className="mb-4">
        <BreadcrumbList>
          <BreadcrumbItem><BreadcrumbLink href={`/folha/${runId}`}>Folha Analítica</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbPage>Holerite - {slip.employeeNome}</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex justify-between items-center mb-6">
        <Button asChild variant="ghost">
          <Link href={`/folha/${runId}`}>
            <ChevronLeft className="mr-2 h-4 w-4" /> Voltar
          </Link>
        </Button>
        <Button onClick={() => window.print()} className="print:hidden">
          <Printer className="mr-2 h-4 w-4" /> Imprimir
        </Button>
      </div>

      {/* Recibo de Pagamento - Visual Contábil Clássico */}
      <div className="bg-white border-2 border-black p-8 shadow-sm text-black font-sans print:shadow-none print:border-none print:p-0">

        {/* Cabeçalho Empresa */}
        <div className="grid grid-cols-4 border-b-2 border-black pb-4 mb-4">
          <div className="col-span-3">
            <h2 className="font-bold text-lg uppercase">{company.razaoSocial}</h2>
            <div className="text-sm">{company.endereco} - {company.cidade}/{company.estado}</div>
            <div className="text-sm font-mono">CNPJ: {formatCNPJ(company.cnpj)}</div>
          </div>
          <div className="col-span-1 text-right flex flex-col justify-between">
            <div className="font-bold border border-black px-2 py-1 text-sm bg-gray-100">
              Recibo de Pagamento de Salário
            </div>
            <div className="text-sm mt-2">
              Referência: <span className="font-bold">{formatCompetencia(run.competencia)}</span>
            </div>
          </div>
        </div>

        {/* Cabeçalho Funcionário */}
        <div className="grid grid-cols-12 gap-2 mb-4 border border-black p-2">
          <div className="col-span-1 border-r border-black pr-2">
            <div className="text-[10px] text-gray-600">Código</div>
            <div className="font-mono font-bold">{slip.employeeId.toString().padStart(6, '0')}</div>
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
        <div className="border border-black min-h-[300px] flex flex-col">
          <div className="grid grid-cols-12 border-b border-black bg-gray-100 font-bold text-xs text-center py-1">
            <div className="col-span-1 border-r border-black">Cód.</div>
            <div className="col-span-5 border-r border-black text-left pl-2">Descrição</div>
            <div className="col-span-2 border-r border-black">Referência</div>
            <div className="col-span-2 border-r border-black">Proventos</div>
            <div className="col-span-2">Descontos</div>
          </div>

          <div className="flex-1 p-1 text-sm font-mono">
            {/* Proventos */}
            {slip.proventos.map((p, i) => (
              <div key={`p-${i}`} className="grid grid-cols-12 mb-1">
                <div className="col-span-1 text-center text-gray-500">{(i + 1).toString().padStart(3, '0')}</div>
                <div className="col-span-5 pl-2 uppercase truncate">{p.descricao}</div>
                <div className="col-span-2 text-center">{i === 0 ? '30,00 d' : '-'}</div>
                <div className="col-span-2 text-right pr-2">{formatCurrency(p.valor).replace('R$', '')}</div>
                <div className="col-span-2 text-right pr-2"></div>
              </div>
            ))}

            {/* Descontos */}
            {slip.descontos.map((d, i) => (
              <div key={`d-${i}`} className="grid grid-cols-12 mb-1 text-red-800">
                <div className="col-span-1 text-center text-gray-500">{(i + 101).toString().padStart(3, '0')}</div>
                <div className="col-span-5 pl-2 uppercase truncate">{d.descricao}</div>
                <div className="col-span-2 text-center">-</div>
                <div className="col-span-2 text-right pr-2"></div>
                <div className="col-span-2 text-right pr-2">{formatCurrency(d.valor).replace('R$', '')}</div>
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
              <div className="p-2 border-r border-black text-right">{formatCurrency(slip.salarioBruto).replace('R$', '')}</div>
              <div className="p-2 text-right">{formatCurrency(slip.salarioBruto - slip.salarioLiquido).replace('R$', '')}</div>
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
          <div className="p-1">
            <div className="text-gray-600">Salário Base</div>
            <div className="font-mono mt-1 font-bold">{formatCurrency(slip.salarioBase)}</div>
          </div>
          <div className="p-1">
            <div className="text-gray-600">Base Cálc. INSS</div>
            <div className="font-mono mt-1 font-bold">{formatCurrency(slip.baseInss)}</div>
          </div>
          <div className="p-1">
            <div className="text-gray-600">Base Cálc. FGTS</div>
            <div className="font-mono mt-1 font-bold">{formatCurrency(slip.salarioBruto)}</div>
          </div>
          <div className="p-1">
            <div className="text-gray-600">FGTS do Mês</div>
            <div className="font-mono mt-1 font-bold">{formatCurrency(slip.fgts)}</div>
          </div>
          <div className="p-1">
            <div className="text-gray-600">Base Cálc. IRRF</div>
            <div className="font-mono mt-1 font-bold">{formatCurrency(slip.baseIrrf)}</div>
          </div>
        </div>

      </div>
    </div>
  );
}
