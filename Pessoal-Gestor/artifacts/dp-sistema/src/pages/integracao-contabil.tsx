import { useState } from "react";
import { useListPayrollRuns } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatCurrency, formatCompetencia, formatDate } from "@/lib/utils";
import { Database, Download, FileSpreadsheet, Send, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function IntegracaoContabil() {
  const { data: runs, isLoading } = useListPayrollRuns();

  // Filtra apenas folhas fechadas para exportação
  const closedRuns = runs?.filter(r => r.status === 'fechada') || [];

  const handleExportContabil = (runId: number, competencia: string) => {
    // Abre a rota de exportação diretamente no navegador para baixar o arquivo CSV
    const url = import.meta.env.BASE_URL?.replace(/\/$/, '') + `/api/export/contabil/${runId}`;
    window.open(url, '_blank');
  };

  const handleExportTransparencia = (runId: number, competencia: string) => {
    // Abre a rota de exportação diretamente no navegador para baixar o arquivo CSV
    const url = import.meta.env.BASE_URL?.replace(/\/$/, '') + `/api/export/transparencia/${runId}`;
    window.open(url, '_blank');
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Integração e Transparência" 
        description="Geração de arquivos consolidados (CSV) das folhas de pagamento fechadas" 
      />

      <div className="grid md:grid-cols-2 gap-6 mb-8">
        <Card className="border-primary/20 shadow-sm bg-blue-50/30 dark:bg-blue-900/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2 text-primary">
              <Database className="h-5 w-5" /> Arquivo Contábil
            </CardTitle>
            <CardDescription>
              Exporta lançamentos sumarizados por conta (Salários, INSS, IRRF, FGTS) no formato CSV com delimitador ponto e vírgula (;). 
              A data de lançamento padrão é o dia 28 da competência.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="border-success/20 shadow-sm bg-green-50/30 dark:bg-green-900/10">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2 text-success">
              <Send className="h-5 w-5" /> Portal da Transparência
            </CardTitle>
            <CardDescription>
              Gera arquivo analítico contendo relação de servidores, lotações, remuneração bruta, descontos totais e remuneração líquida, conforme exigência legal.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Competência</TableHead>
              <TableHead>Fechamento</TableHead>
              <TableHead className="text-right">Total Bruto</TableHead>
              <TableHead className="text-right">Total Líquido</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right">Geração de Arquivos</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(3).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32 ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32 ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-20 mx-auto rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-48 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : closedRuns.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <CheckCircle2 className="h-8 w-8 text-muted-foreground/30 mb-2" />
                    <span>Nenhuma folha fechada disponível para exportação.</span>
                    <span className="text-xs">Feche o processamento de uma folha no menu Folha de Pagamento.</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              closedRuns.map((run) => (
                <TableRow key={run.id}>
                  <TableCell className="font-bold text-base">
                    {formatCompetencia(run.competencia)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {run.dataFechamento ? formatDate(run.dataFechamento) : '-'}
                  </TableCell>
                  <TableCell className="text-right font-mono font-medium">
                    {formatCurrency(run.totalProventos)}
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold text-primary">
                    {formatCurrency(run.totalLiquido)}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="success" className="uppercase text-[10px]">
                      {run.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="text-primary hover:text-primary hover:bg-primary/10 border-primary/30"
                        onClick={() => handleExportContabil(run.id, run.competencia)}
                        title="Download arquivo para sistema contábil"
                      >
                        <FileSpreadsheet className="h-4 w-4 mr-2" />
                        Contábil
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        className="text-success hover:text-success hover:bg-success/10 border-success/30"
                        onClick={() => handleExportTransparencia(run.id, run.competencia)}
                        title="Download arquivo para portal da transparência"
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Transparência
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}