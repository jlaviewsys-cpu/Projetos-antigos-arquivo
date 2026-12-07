import { useState, useMemo } from "react";
import { 
  useListThirteenthSalaries,
  getListThirteenthSalariesQueryKey,
  useGenerateThirteenthSalaries,
  usePayThirteenthSalary,
  useListCompanies,
  type ThirteenthSalary,
  type ThirteenthTipoParcela
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Gift, PlayCircle, CheckCircle2, Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export default function DecimoTerceiro() {
  const queryClient = useQueryClient();
  const { data: companies } = useListCompanies();
  
  const currentYear = new Date().getFullYear();
  
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>("");
  const [anoReferencia, setAnoReferencia] = useState<string>(currentYear.toString());
  const [tipoParcela, setTipoParcela] = useState<ThirteenthTipoParcela>("primeira");

  // Only fetch if company is selected
  const thirteenthListParams = {
    companyId: selectedCompanyId ? Number(selectedCompanyId) : undefined,
    anoReferencia: Number(anoReferencia)
  };
  const { data: thirteenthList, isLoading, isFetching } = useListThirteenthSalaries(
    thirteenthListParams,
    { query: { enabled: !!selectedCompanyId, queryKey: getListThirteenthSalariesQueryKey(thirteenthListParams) } }
  );

  const generateMutation = useGenerateThirteenthSalaries();
  const payMutation = usePayThirteenthSalary();

  // Filter list by selected parcela to show only relevant results
  const filteredList = useMemo(() => {
    if (!thirteenthList) return [];
    return thirteenthList.filter(item => item.tipoParcela === tipoParcela);
  }, [thirteenthList, tipoParcela]);

  const totals = useMemo(() => {
    if (!filteredList.length) return null;
    return filteredList.reduce((acc, curr) => ({
      bruto: acc.bruto + (curr.valorBrutoTotal || 0),
      inss: acc.inss + (curr.valorInss || 0),
      irrf: acc.irrf + (curr.valorIrrf || 0),
      liquido: acc.liquido + (curr.valorLiquido || 0),
      parcela: acc.parcela + (curr.valorParcela || 0)
    }), { bruto: 0, inss: 0, irrf: 0, liquido: 0, parcela: 0 });
  }, [filteredList]);

  const handleGenerate = () => {
    if (!selectedCompanyId || !anoReferencia || !tipoParcela) return;
    
    generateMutation.mutate({
      data: {
        companyId: Number(selectedCompanyId),
        anoReferencia: Number(anoReferencia),
        tipoParcela: tipoParcela
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/thirteenth-salaries"] });
      }
    });
  };

  const handlePay = (id: number) => {
    payMutation.mutate({
      id,
      data: {} // Uses current date on backend
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/thirteenth-salaries"] });
      }
    });
  };

  const handlePayAll = () => {
    if (!filteredList.length) return;
    
    if (confirm(`Tem certeza que deseja marcar ${filteredList.length} registro(s) como pago(s)?`)) {
      // In a real app we'd have a bulk endpoint, but for now we iterate
      filteredList.forEach(item => {
        if (item.status !== 'pago') {
          payMutation.mutate({ id: item.id, data: {} });
        }
      });
      // Invalidate after a delay to let mutations finish
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: ["/api/thirteenth-salaries"] });
      }, 1000);
    }
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="13º Salário" 
        description="Cálculo e pagamento da gratificação natalina" 
      />

      <Card className="border-border">
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            <div>
              <Label className="mb-2 block text-xs font-medium text-muted-foreground">Empresa</Label>
              <select 
                value={selectedCompanyId}
                onChange={(e) => setSelectedCompanyId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Selecione uma empresa...</option>
                {companies?.map(c => <option key={c.id} value={c.id}>{c.razaoSocial}</option>)}
              </select>
            </div>
            
            <div>
              <Label className="mb-2 block text-xs font-medium text-muted-foreground">Ano Base</Label>
              <Input 
                type="number" 
                value={anoReferencia}
                onChange={(e) => setAnoReferencia(e.target.value)}
                min="2000"
                max="2100"
                className="h-10"
              />
            </div>

            <div>
              <Label className="mb-2 block text-xs font-medium text-muted-foreground">Tipo de Parcela</Label>
              <select 
                value={tipoParcela}
                onChange={(e) => setTipoParcela(e.target.value as ThirteenthTipoParcela)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="primeira">Primeira Parcela (Até 30/11)</option>
                <option value="segunda">Segunda Parcela (Até 20/12)</option>
                <option value="integral">Parcela Única (Integral)</option>
              </select>
            </div>

            <div>
              <Button 
                onClick={handleGenerate} 
                disabled={!selectedCompanyId || !anoReferencia || generateMutation.isPending}
                className="w-full h-10"
              >
                <PlayCircle className="h-4 w-4 mr-2" />
                {generateMutation.isPending ? "Calculando..." : "Calcular em Lote"}
              </Button>
            </div>
          </div>

          <div className="mt-4 bg-muted/50 p-3 rounded-md flex items-start gap-2 text-sm">
            <Info className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
            <div className="text-muted-foreground">
              {tipoParcela === 'primeira' && "A 1ª parcela antecipa 50% do valor proporcional sem descontos. Deve ser paga até 30 de novembro."}
              {tipoParcela === 'segunda' && "A 2ª parcela paga o restante, abatendo o adiantamento e descontando INSS e IRRF sobre o valor total. Prazo: 20 de dezembro."}
              {tipoParcela === 'integral' && "Parcela única paga o valor total de uma só vez, já com todos os descontos aplicados."}
            </div>
          </div>
        </CardContent>
      </Card>

      {selectedCompanyId && (
        <Card>
          <div className="flex items-center justify-between p-4 border-b">
            <h3 className="font-semibold">Resultados do Cálculo</h3>
            {filteredList.length > 0 && (
               <Button variant="outline" size="sm" onClick={handlePayAll}>
                 <CheckCircle2 className="h-4 w-4 mr-2" />
                 Marcar Todos como Pagos
               </Button>
            )}
          </div>
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Funcionário</TableHead>
                <TableHead className="text-right">Meses</TableHead>
                <TableHead className="text-right">Salário Base</TableHead>
                {tipoParcela === 'segunda' && <TableHead className="text-right">Adiantamento</TableHead>}
                {(tipoParcela === 'segunda' || tipoParcela === 'integral') && (
                  <>
                    <TableHead className="text-right">INSS</TableHead>
                    <TableHead className="text-right">IRRF</TableHead>
                  </>
                )}
                <TableHead className="text-right font-bold text-primary">Valor a Pagar</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-right">Ação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(isLoading || isFetching) ? (
                Array(3).fill(0).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-12 ml-auto" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24 ml-auto" /></TableCell>
                    {tipoParcela === 'segunda' && <TableCell><Skeleton className="h-4 w-24 ml-auto" /></TableCell>}
                    {(tipoParcela === 'segunda' || tipoParcela === 'integral') && (
                      <>
                        <TableCell><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                      </>
                    )}
                    <TableCell><Skeleton className="h-5 w-24 ml-auto" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-20 mx-auto rounded-full" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-20 ml-auto" /></TableCell>
                  </TableRow>
                ))
              ) : filteredList.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={tipoParcela === 'segunda' ? 9 : tipoParcela === 'integral' ? 8 : 6} className="text-center py-12 text-muted-foreground">
                    <div className="flex flex-col items-center gap-2">
                      <Gift className="h-8 w-8 text-muted-foreground/50" />
                      <span>Nenhum cálculo encontrado. Clique em "Calcular em Lote" para gerar.</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredList.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium text-sm">{item.employeeNome}</TableCell>
                    <TableCell className="text-right text-sm">{item.mesesTrabalhados}/12</TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground">{formatCurrency(item.salarioBase)}</TableCell>
                    
                    {tipoParcela === 'segunda' && (
                      <TableCell className="text-right text-sm text-destructive">{formatCurrency(item.valorAdiantamento)}</TableCell>
                    )}
                    
                    {(tipoParcela === 'segunda' || tipoParcela === 'integral') && (
                      <>
                        <TableCell className="text-right text-sm text-destructive">{formatCurrency(item.valorInss)}</TableCell>
                        <TableCell className="text-right text-sm text-destructive">{formatCurrency(item.valorIrrf)}</TableCell>
                      </>
                    )}
                    
                    <TableCell className="text-right font-bold text-primary">{formatCurrency(item.valorParcela)}</TableCell>
                    
                    <TableCell className="text-center">
                      <Badge variant={item.status === 'pago' ? 'success' : 'secondary'} className="uppercase text-[10px]">
                        {item.status}
                      </Badge>
                      {item.dataPagamento && (
                        <div className="text-[10px] text-muted-foreground mt-1">{formatDate(item.dataPagamento)}</div>
                      )}
                    </TableCell>
                    
                    <TableCell className="text-right">
                      {item.status === 'calculado' ? (
                        <Button variant="ghost" size="sm" onClick={() => handlePay(item.id)} disabled={payMutation.isPending}>
                          Pagar
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground inline-block px-3 py-1">Pago</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
            {totals && filteredList.length > 0 && (
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={2}>Totais ({filteredList.length} funcionários)</TableCell>
                  <TableCell className="text-right text-muted-foreground">-</TableCell>
                  
                  {tipoParcela === 'segunda' && <TableCell className="text-right text-destructive">-</TableCell>}
                  
                  {(tipoParcela === 'segunda' || tipoParcela === 'integral') && (
                    <>
                      <TableCell className="text-right font-medium text-destructive">{formatCurrency(totals.inss)}</TableCell>
                      <TableCell className="text-right font-medium text-destructive">{formatCurrency(totals.irrf)}</TableCell>
                    </>
                  )}
                  
                  <TableCell className="text-right font-bold text-primary">{formatCurrency(totals.parcela)}</TableCell>
                  <TableCell colSpan={2}></TableCell>
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </Card>
      )}
    </div>
  );
}
