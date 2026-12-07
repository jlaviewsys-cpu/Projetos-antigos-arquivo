import { useParams, Link } from "wouter";
import { useGetEmployeeTermination, useGetCompany, useGetEmployee, getGetCompanyQueryKey, getGetEmployeeTerminationQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Skeleton } from "@/components/shared";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { formatCurrency, formatCNPJ, formatDate } from "@/lib/utils";
import { Printer, ChevronLeft, FileText } from "lucide-react";

const getMotivoLabel = (motivo: string) => {
  const map: Record<string, string> = {
    dispensa_sem_justa_causa: "Dispensa sem justa causa",
    dispensa_com_justa_causa: "Dispensa com justa causa",
    pedido_demissao: "Pedido de demissão",
    termino_contrato_experiencia: "Término do contrato de experiência",
    acordo_mutuo: "Acordo mútuo"
  };
  return map[motivo] || motivo;
};

const getAvisoPrevioLabel = (tipo: string) => {
  const map: Record<string, string> = {
    trabalhado: "Trabalhado",
    indenizado: "Indenizado",
    dispensado: "Dispensado"
  };
  return map[tipo] || tipo;
};

export default function Rescisao() {
  const { id } = useParams();
  const employeeId = Number(id);

  const { data: employee, isLoading: isEmployeeLoading } = useGetEmployee(employeeId);
  const { data: termination, isLoading: isTerminationLoading, error } = useGetEmployeeTermination(employeeId, {
    query: {
      enabled: employee?.status === 'inativo',
      retry: false,
      queryKey: getGetEmployeeTerminationQueryKey(employeeId)
    }
  });
  
  const { data: company } = useGetCompany(employee?.companyId || 0, { 
    query: { 
      enabled: !!employee?.companyId, 
      queryKey: getGetCompanyQueryKey(employee?.companyId || 0) 
    }
  });

  if (isEmployeeLoading || (employee?.status === 'inativo' && isTerminationLoading)) {
    return <div className="p-8 max-w-4xl mx-auto"><Skeleton className="h-96 w-full" /></div>;
  }

  if (employee?.status !== 'inativo' || error || !termination) {
    return (
      <div className="p-8 space-y-6 max-w-4xl mx-auto">
        <Breadcrumb className="mb-4">
          <BreadcrumbList>
            <BreadcrumbItem><BreadcrumbLink href={`/funcionarios/${employeeId}`}>Funcionário</BreadcrumbLink></BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem><BreadcrumbPage>Rescisão</BreadcrumbPage></BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="text-center py-12">
          <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-lg font-medium">Nenhuma rescisão encontrada</h2>
          <p className="text-muted-foreground">Este funcionário não possui uma rescisão registrada.</p>
          <Button asChild className="mt-4" variant="outline">
            <Link href={`/funcionarios/${employeeId}`}>Voltar</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!company) return null;

  return (
    <div className="p-8 space-y-6 max-w-4xl mx-auto bg-muted/20 min-h-full">
      <Breadcrumb className="mb-4 print:hidden">
        <BreadcrumbList>
          <BreadcrumbItem><BreadcrumbLink href={`/funcionarios/${employeeId}`}>Funcionário</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbPage>Termo de Rescisão - {termination.employeeNome}</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="flex justify-between items-center mb-6 print:hidden">
        <Button asChild variant="ghost">
          <Link href={`/funcionarios/${employeeId}`}>
            <ChevronLeft className="mr-2 h-4 w-4" /> Voltar
          </Link>
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="mr-2 h-4 w-4" /> Imprimir TRCT
        </Button>
      </div>

      {/* Documento de Rescisão (TRCT) - Visual Contábil Clássico */}
      <div className="bg-white border-2 border-black p-8 shadow-sm text-black font-sans print:shadow-none print:border-none print:p-0">
        
        {/* Cabeçalho */}
        <div className="border-b-2 border-black pb-4 mb-4 text-center">
          <h1 className="font-bold text-xl uppercase">Termo de Rescisão do Contrato de Trabalho</h1>
        </div>

        {/* Empregador */}
        <div className="mb-4 border border-black p-2">
          <div className="font-bold bg-gray-100 border-b border-black mb-2 p-1 text-sm uppercase">Identificação do Empregador</div>
          <div className="grid grid-cols-12 gap-2 text-sm">
            <div className="col-span-8">
              <span className="text-gray-600 text-[10px] block">Razão Social</span>
              <span className="font-bold uppercase">{company.razaoSocial}</span>
            </div>
            <div className="col-span-4">
              <span className="text-gray-600 text-[10px] block">CNPJ</span>
              <span className="font-mono">{formatCNPJ(company.cnpj)}</span>
            </div>
            <div className="col-span-12">
              <span className="text-gray-600 text-[10px] block">Endereço</span>
              <span>{company.endereco} - {company.cidade}/{company.estado} - CEP: {company.cep}</span>
            </div>
          </div>
        </div>

        {/* Empregado */}
        <div className="mb-4 border border-black p-2">
          <div className="font-bold bg-gray-100 border-b border-black mb-2 p-1 text-sm uppercase">Identificação do Trabalhador</div>
          <div className="grid grid-cols-12 gap-2 text-sm">
            <div className="col-span-8">
              <span className="text-gray-600 text-[10px] block">Nome</span>
              <span className="font-bold uppercase">{termination.employeeNome}</span>
            </div>
            <div className="col-span-4">
              <span className="text-gray-600 text-[10px] block">CPF</span>
              <span className="font-mono">{employee.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")}</span>
            </div>
            <div className="col-span-4">
              <span className="text-gray-600 text-[10px] block">Data de Admissão</span>
              <span className="font-mono">{formatDate(employee.dataAdmissao)}</span>
            </div>
            <div className="col-span-4">
              <span className="text-gray-600 text-[10px] block">Data de Demissão</span>
              <span className="font-mono">{formatDate(termination.dataDemissao)}</span>
            </div>
            <div className="col-span-4">
              <span className="text-gray-600 text-[10px] block">Aviso Prévio ({getAvisoPrevioLabel(termination.avisoPrevio)})</span>
              <span className="font-mono">{termination.diasAvisoPrevio} dias</span>
            </div>
            <div className="col-span-12">
              <span className="text-gray-600 text-[10px] block">Causa do Afastamento</span>
              <span className="uppercase font-bold">{getMotivoLabel(termination.motivo)}</span>
            </div>
          </div>
        </div>

        {/* Tabela de Verbas e Descontos */}
        <div className="border border-black min-h-[300px] flex flex-col mb-4">
          <div className="font-bold bg-gray-100 border-b border-black p-1 text-sm uppercase text-center">Discriminação das Verbas Rescisórias</div>
          <div className="grid grid-cols-12 border-b border-black bg-gray-50 font-bold text-xs text-center py-1">
            <div className="col-span-6 border-r border-black text-left pl-2">Descrição da Verba</div>
            <div className="col-span-3 border-r border-black">Valor Pago (Proventos)</div>
            <div className="col-span-3">Deduções (Descontos)</div>
          </div>
          
          <div className="flex-1 p-1 text-sm font-mono">
            {termination.saldoSalario > 0 && (
              <div className="grid grid-cols-12 mb-1">
                <div className="col-span-6 pl-2 uppercase">Saldo de Salário</div>
                <div className="col-span-3 text-right pr-2">{formatCurrency(termination.saldoSalario).replace('R$', '')}</div>
                <div className="col-span-3 text-right pr-2"></div>
              </div>
            )}
            
            {termination.avisoPrevioValor > 0 && (
              <div className="grid grid-cols-12 mb-1">
                <div className="col-span-6 pl-2 uppercase">Aviso Prévio Indenizado</div>
                <div className="col-span-3 text-right pr-2">{formatCurrency(termination.avisoPrevioValor).replace('R$', '')}</div>
                <div className="col-span-3 text-right pr-2"></div>
              </div>
            )}

            {termination.decimoTerceiroProporcional > 0 && (
              <div className="grid grid-cols-12 mb-1">
                <div className="col-span-6 pl-2 uppercase">13º Salário Proporcional</div>
                <div className="col-span-3 text-right pr-2">{formatCurrency(termination.decimoTerceiroProporcional).replace('R$', '')}</div>
                <div className="col-span-3 text-right pr-2"></div>
              </div>
            )}

            {termination.feriasProporcionais > 0 && (
              <div className="grid grid-cols-12 mb-1">
                <div className="col-span-6 pl-2 uppercase">Férias Proporcionais</div>
                <div className="col-span-3 text-right pr-2">{formatCurrency(termination.feriasProporcionais).replace('R$', '')}</div>
                <div className="col-span-3 text-right pr-2"></div>
              </div>
            )}

            {termination.tercoFerias > 0 && (
              <div className="grid grid-cols-12 mb-1">
                <div className="col-span-6 pl-2 uppercase">1/3 S/ Férias Proporcionais</div>
                <div className="col-span-3 text-right pr-2">{formatCurrency(termination.tercoFerias).replace('R$', '')}</div>
                <div className="col-span-3 text-right pr-2"></div>
              </div>
            )}

            {termination.feriasVencidas > 0 && (
              <div className="grid grid-cols-12 mb-1">
                <div className="col-span-6 pl-2 uppercase">Férias Vencidas</div>
                <div className="col-span-3 text-right pr-2">{formatCurrency(termination.feriasVencidas).replace('R$', '')}</div>
                <div className="col-span-3 text-right pr-2"></div>
              </div>
            )}

            {termination.tercoFeriasVencidas > 0 && (
              <div className="grid grid-cols-12 mb-1">
                <div className="col-span-6 pl-2 uppercase">1/3 S/ Férias Vencidas</div>
                <div className="col-span-3 text-right pr-2">{formatCurrency(termination.tercoFeriasVencidas).replace('R$', '')}</div>
                <div className="col-span-3 text-right pr-2"></div>
              </div>
            )}

            {/* Descontos */}
            {termination.totalInss > 0 && (
              <div className="grid grid-cols-12 mb-1 text-red-800">
                <div className="col-span-6 pl-2 uppercase">INSS S/ Salário / 13º</div>
                <div className="col-span-3 text-right pr-2"></div>
                <div className="col-span-3 text-right pr-2">{formatCurrency(termination.totalInss).replace('R$', '')}</div>
              </div>
            )}
            
            {termination.totalIrrf > 0 && (
              <div className="grid grid-cols-12 mb-1 text-red-800">
                <div className="col-span-6 pl-2 uppercase">IRRF S/ Salário / 13º / Férias</div>
                <div className="col-span-3 text-right pr-2"></div>
                <div className="col-span-3 text-right pr-2">{formatCurrency(termination.totalIrrf).replace('R$', '')}</div>
              </div>
            )}
          </div>
        </div>

        {/* Totais */}
        <div className="grid grid-cols-12 border border-black mb-4">
          <div className="col-span-6 p-2 border-r border-black font-bold flex justify-between">
            <span>Total de Proventos:</span>
            <span className="font-mono">{formatCurrency(termination.totalProventos)}</span>
          </div>
          <div className="col-span-6 p-2 font-bold flex justify-between">
            <span>Total de Descontos:</span>
            <span className="font-mono">{formatCurrency(termination.totalDescontos)}</span>
          </div>
          <div className="col-span-12 p-2 border-t border-black bg-gray-100 flex items-center justify-between">
            <span className="font-bold text-lg">Valor Líquido da Rescisão:</span>
            <span className="font-mono font-bold text-2xl">{formatCurrency(termination.totalLiquido)}</span>
          </div>
        </div>

        {/* FGTS */}
        <div className="mb-4 border border-black p-2">
          <div className="font-bold bg-gray-100 border-b border-black mb-2 p-1 text-sm uppercase">Informações de FGTS</div>
          <div className="grid grid-cols-12 gap-2 text-sm">
            <div className="col-span-6">
              <span className="text-gray-600 text-[10px] block">Saldo Estimado Base para Multa</span>
              <span className="font-mono font-bold">{formatCurrency(termination.fgtsBaseEstimado)}</span>
            </div>
            <div className="col-span-6">
              <span className="text-gray-600 text-[10px] block">Multa Rescisória (GRRF)</span>
              <span className="font-mono font-bold">{formatCurrency(termination.multaFgts)}</span>
            </div>
          </div>
        </div>

        {/* Seguro-Desemprego */}
        <div className="mb-6 border border-black p-2">
          <div className="font-bold bg-gray-100 border-b border-black mb-2 p-1 text-sm uppercase">Seguro-Desemprego</div>
          <div className="grid grid-cols-12 gap-2 text-sm">
            {termination.seguroDesempregoElegivel ? (
              <>
                <div className="col-span-12 mb-2">
                  <span className="font-bold">Direito ao benefício reconhecido.</span>
                  {termination.guiaSeguroDesempregoId && (
                    <>
                      <span className="ml-2 text-xs print:hidden">
                        (Guia gerada - <Link href="/guias" className="text-blue-600 hover:underline font-medium">Ver em Guias e Impostos</Link>)
                      </span>
                      <span className="ml-2 text-xs hidden print:inline">
                        (Guia de requerimento gerada)
                      </span>
                    </>
                  )}
                </div>
                <div className="col-span-4">
                  <span className="text-gray-600 text-[10px] block">Número de Parcelas</span>
                  <span className="font-mono font-bold">{termination.seguroDesempregoParcelas} parcelas</span>
                </div>
                <div className="col-span-4">
                  <span className="text-gray-600 text-[10px] block">Valor da Parcela</span>
                  <span className="font-mono font-bold">{formatCurrency(termination.seguroDesempregoValorParcela || 0)}</span>
                </div>
                <div className="col-span-4">
                  <span className="text-gray-600 text-[10px] block">Valor Total Estimado</span>
                  <span className="font-mono font-bold">{formatCurrency((termination.seguroDesempregoParcelas || 0) * (termination.seguroDesempregoValorParcela || 0))}</span>
                </div>
              </>
            ) : (
              <div className="col-span-12">
                <span className="text-gray-500 italic">Trabalhador não possui direito ao benefício nesta rescisão.</span>
              </div>
            )}
          </div>
        </div>

        {/* Assinaturas */}
        <div className="mt-12 mb-8 flex justify-between">
          <div className="border-t border-black w-5/12 text-center text-xs pt-2">
            <div>{company.razaoSocial}</div>
            <div className="text-gray-600">Empregador</div>
          </div>
          <div className="border-t border-black w-5/12 text-center text-xs pt-2">
            <div className="uppercase">{termination.employeeNome}</div>
            <div className="text-gray-600">Trabalhador</div>
          </div>
        </div>
      </div>
    </div>
  );
}
