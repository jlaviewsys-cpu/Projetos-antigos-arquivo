import { Link } from "wouter";
import { useListPayrollRuns, useCreatePayrollRun, useListCompanies } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatCurrency, formatCompetencia, formatDate } from "@/lib/utils";
import { Calculator, Plus, ChevronRight, Lock, Unlock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useQueryClient } from "@tanstack/react-query";

export default function Folha() {
  const { data: companies } = useListCompanies();
  const { data: runs, isLoading } = useListPayrollRuns();
  const [isCreating, setIsCreating] = useState(false);
  const createRun = useCreatePayrollRun();
  const queryClient = useQueryClient();

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    createRun.mutate({
      data: {
        companyId: Number(formData.get("companyId")),
        competencia: formData.get("competencia") as string
      }
    }, {
      onSuccess: () => {
        setIsCreating(false);
        queryClient.invalidateQueries({ queryKey: ["/api/payroll-runs"] });
      }
    });
  };

  const getCompanyName = (id: number) => {
    return companies?.find(c => c.id === id)?.razaoSocial || "Empresa Desconhecida";
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Folhas de Pagamento" 
        description="Gestão de competências e processamento de cálculos" 
        actions={
          <Button onClick={() => setIsCreating(!isCreating)}>
            <Plus className="mr-2 h-4 w-4" />
            Abrir Nova Folha
          </Button>
        }
      />

      {isCreating && (
        <Card className="mb-6 border-primary/20 shadow-md">
          <CardHeader className="bg-primary/5 pb-4 border-b">
            <CardTitle className="text-lg">Abrir Nova Competência</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleCreate} className="flex gap-4 items-end">
              <div className="space-y-2 flex-1">
                <Label>Empresa</Label>
                <select 
                  name="companyId" 
                  required 
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">Selecione...</option>
                  {companies?.map(c => <option key={c.id} value={c.id}>{c.razaoSocial}</option>)}
                </select>
              </div>
              <div className="space-y-2 w-48">
                <Label>Competência (YYYY-MM)</Label>
                <Input name="competencia" required placeholder="2023-10" pattern="\d{4}-\d{2}" className="font-mono" />
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={() => setIsCreating(false)}>Cancelar</Button>
                <Button type="submit" disabled={createRun.isPending}>Gerar Lançamento</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Competência</TableHead>
              <TableHead>Empresa</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right">Total Líquido</TableHead>
              <TableHead className="text-right">Inss / FGTS</TableHead>
              <TableHead className="text-center">Funcionários</TableHead>
              <TableHead className="text-right"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(3).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-6 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-20 mx-auto rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24 ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24 ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : runs?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Calculator className="h-8 w-8 text-muted-foreground/50" />
                    <span>Nenhuma folha de pagamento encontrada</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              runs?.map((run) => (
                <TableRow key={run.id} className="group">
                  <TableCell>
                    <div className="font-mono font-bold text-lg">{formatCompetencia(run.competencia)}</div>
                    {run.dataFechamento && (
                      <div className="text-xs text-muted-foreground">Fechada em {formatDate(run.dataFechamento)}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-sm font-medium">{getCompanyName(run.companyId)}</TableCell>
                  <TableCell className="text-center">
                    {run.status === 'aberta' ? (
                      <Badge variant="outline" className="border-primary/50 text-primary bg-primary/5">
                        <Unlock className="w-3 h-3 mr-1" /> Aberta
                      </Badge>
                    ) : (
                      <Badge variant="secondary">
                        <Lock className="w-3 h-3 mr-1" /> Fechada
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-mono font-medium text-success">
                    {run.totalLiquido ? formatCurrency(run.totalLiquido) : '-'}
                  </TableCell>
                  <TableCell className="text-right font-mono text-xs text-muted-foreground">
                    <div>{run.totalInss ? formatCurrency(run.totalInss) : '-'} (I)</div>
                    <div>{run.totalFgts ? formatCurrency(run.totalFgts) : '-'} (F)</div>
                  </TableCell>
                  <TableCell className="text-center text-sm">
                    {run.totalFuncionarios || 0}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button asChild variant="ghost" size="icon">
                      <Link href={`/folha/${run.id}`}>
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    </Button>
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
