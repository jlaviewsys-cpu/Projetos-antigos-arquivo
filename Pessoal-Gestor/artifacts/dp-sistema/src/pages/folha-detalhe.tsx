import { useParams, Link } from "wouter";
import { 
  useGetPayrollRun, 
  useGetPayrollSummary,
  useListPayslipsByRun,
  useClosePayrollRun
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { formatCurrency, formatCompetencia } from "@/lib/utils";
import { Lock, FileText, BarChart3, Receipt } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

export default function FolhaDetalhe() {
  const { id } = useParams();
  const runId = Number(id);
  const queryClient = useQueryClient();

  const { data: run, isLoading: isRunLoading } = useGetPayrollRun(runId);
  const { data: summary, isLoading: isSummaryLoading } = useGetPayrollSummary(runId);
  const { data: payslips, isLoading: isPayslipsLoading } = useListPayslipsByRun(runId);
  const closeRun = useClosePayrollRun();

  const handleClose = () => {
    if (confirm("Atenção! Ao fechar a folha, os valores serão consolidados e não poderão ser alterados. Deseja continuar?")) {
      closeRun.mutate({ id: runId }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: [`/api/payroll-runs/${runId}`] });
        }
      });
    }
  };

  if (isRunLoading || isSummaryLoading) {
    return <div className="p-8"><Skeleton className="h-64 w-full" /></div>;
  }

  if (!run) return <div className="p-8">Folha não encontrada</div>;

  return (
    <div className="p-8 space-y-6 max-w-6xl mx-auto">
      <Breadcrumb className="mb-4">
        <BreadcrumbList>
          <BreadcrumbItem><BreadcrumbLink href="/folha">Folhas</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem><BreadcrumbPage>{formatCompetencia(run.competencia)}</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <PageHeader 
        title={`Folha de Pagamento - ${formatCompetencia(run.competencia)}`}
        description={run.status === 'aberta' ? 'Modo de visualização (Valores não consolidados)' : 'Folha Fechada Oficial'}
        actions={
          <div className="flex items-center gap-2">
            <Button asChild variant="outline">
              <Link href={`/folha/${runId}/relatorios`}>
                <BarChart3 className="w-4 h-4 mr-2" /> Relatórios
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/folha/${runId}/holerites`}>
                <Receipt className="w-4 h-4 mr-2" /> Emitir Holerites
              </Link>
            </Button>
            {run.status === 'aberta' && (
              <Button onClick={handleClose} disabled={closeRun.isPending} variant="destructive">
                <Lock className="w-4 h-4 mr-2" /> Encerrar Folha
              </Button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="p-4">
            <div className="text-sm font-medium text-muted-foreground mb-1">Total Proventos</div>
            <div className="text-2xl font-bold font-mono text-primary">{formatCurrency(run.totalProventos || 0)}</div>
          </CardContent>
        </Card>
        <Card className="bg-destructive/5 border-destructive/20">
          <CardContent className="p-4">
            <div className="text-sm font-medium text-muted-foreground mb-1">Total Descontos</div>
            <div className="text-2xl font-bold font-mono text-destructive">{formatCurrency(run.totalDescontos || 0)}</div>
          </CardContent>
        </Card>
        <Card className="bg-success/5 border-success/20 md:col-span-2">
          <CardContent className="p-4">
            <div className="text-sm font-medium text-muted-foreground mb-1">Total Líquido a Pagar</div>
            <div className="text-3xl font-bold font-mono text-success">{formatCurrency(run.totalLiquido || 0)}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="md:col-span-1">
          <CardHeader className="py-4 border-b">
            <CardTitle className="text-base">Resumo por Departamento</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableBody>
                {summary?.porDepartamento?.map(dept => (
                  <TableRow key={dept.departmentId || 'none'}>
                    <TableCell className="py-3">
                      <div className="font-medium text-sm">{dept.departmentNome}</div>
                      <div className="text-xs text-muted-foreground">{dept.totalFuncionarios} func.</div>
                    </TableCell>
                    <TableCell className="py-3 text-right font-mono font-medium">
                      {formatCurrency(dept.totalLiquido)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader className="py-4 border-b flex flex-row items-center justify-between">
            <CardTitle className="text-base">Folha Analítica (Holerites)</CardTitle>
            <div className="text-sm text-muted-foreground">{run.totalFuncionarios} registros</div>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Funcionário</TableHead>
                  <TableHead className="text-right">Proventos</TableHead>
                  <TableHead className="text-right">Descontos</TableHead>
                  <TableHead className="text-right">Líquido</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isPayslipsLoading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-4">Carregando...</TableCell></TableRow>
                ) : payslips?.map(slip => (
                  <TableRow key={slip.id}>
                    <TableCell>
                      <div className="font-medium">{slip.employeeNome}</div>
                      <div className="text-xs text-muted-foreground">{slip.departmentNome} • {slip.cargoNome}</div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm">{formatCurrency(slip.salarioBruto)}</TableCell>
                    <TableCell className="text-right font-mono text-sm text-destructive">-{formatCurrency(slip.salarioBruto - slip.salarioLiquido)}</TableCell>
                    <TableCell className="text-right font-mono font-bold">{formatCurrency(slip.salarioLiquido)}</TableCell>
                    <TableCell className="text-right">
                      <Button asChild variant="outline" size="sm" className="h-8">
                        <Link href={`/folha/${run.id}/holerite/${slip.id}`}>
                          <FileText className="w-4 h-4 mr-2" /> Ver
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
