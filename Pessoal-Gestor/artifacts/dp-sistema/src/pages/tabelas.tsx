import { useState } from "react";
import { useListTaxBrackets, useCreateTaxBracket, useDeleteTaxBracket } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatCurrency } from "@/lib/utils";
import { Plus, Trash2, FileSpreadsheet, AlertTriangle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { type TaxTableType } from "@workspace/api-client-react";

export default function Tabelas() {
  const [activeTab, setActiveTab] = useState<"inss" | "irrf" | "salario_minimo">("inss");
  const [ano, setAno] = useState<number>(new Date().getFullYear());
  
  const { data: brackets, isLoading } = useListTaxBrackets({ tabela: activeTab, ano });
  const { data: salarioMinimoBrackets } = useListTaxBrackets({ tabela: "salario_minimo", ano });
  const queryClient = useQueryClient();
  const deleteBracket = useDeleteTaxBracket();
  const [isCreating, setIsCreating] = useState(false);

  const salarioMinimoAno = salarioMinimoBrackets?.[0]?.valorMinimo ?? null;
  const inssFaixa1 = activeTab === "inss" ? brackets?.find((b) => b.faixaOrdem === 1) : undefined;
  const inssDesalinhado =
    activeTab === "inss" &&
    salarioMinimoAno != null &&
    inssFaixa1 != null &&
    inssFaixa1.valorMaximo !== salarioMinimoAno;

  const handleDelete = (id: number) => {
    if (confirm("Tem certeza que deseja remover esta faixa?")) {
      deleteBracket.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/tax-brackets"] });
        }
      });
    }
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Tabelas e Faixas de Contribuição" 
        description="Parâmetros legais para cálculo de impostos na folha" 
        actions={
          <Button onClick={() => setIsCreating(!isCreating)}>
            <Plus className="mr-2 h-4 w-4" />
            Nova Faixa
          </Button>
        }
      />

      <div className="flex justify-between items-center mb-6">
        <div className="flex bg-muted p-1 rounded-md">
          <button 
            className={`px-4 py-2 text-sm font-medium rounded-sm transition-colors ${activeTab === 'inss' ? 'bg-background shadow-sm' : 'text-muted-foreground hover:bg-muted-foreground/10'}`}
            onClick={() => setActiveTab('inss')}
          >
            Tabela INSS
          </button>
          <button 
            className={`px-4 py-2 text-sm font-medium rounded-sm transition-colors ${activeTab === 'irrf' ? 'bg-background shadow-sm' : 'text-muted-foreground hover:bg-muted-foreground/10'}`}
            onClick={() => setActiveTab('irrf')}
          >
            Tabela IRRF
          </button>
          <button 
            className={`px-4 py-2 text-sm font-medium rounded-sm transition-colors ${activeTab === 'salario_minimo' ? 'bg-background shadow-sm' : 'text-muted-foreground hover:bg-muted-foreground/10'}`}
            onClick={() => setActiveTab('salario_minimo')}
          >
            Salário Mínimo
          </button>
        </div>
        
        <div className="flex items-center gap-2">
          <Label>Ano Base:</Label>
          <Input 
            type="number" 
            value={ano} 
            onChange={e => setAno(Number(e.target.value))}
            className="w-24 h-9"
          />
        </div>
      </div>

      {inssDesalinhado && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg p-4 flex gap-3 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div>
            <strong className="block mb-1">1ª faixa do INSS desatualizada</strong>
            O teto da 1ª faixa está em {formatCurrency(inssFaixa1!.valorMaximo ?? 0)}, mas o salário mínimo cadastrado para {ano} é {formatCurrency(salarioMinimoAno!)}. Atualize a faixa para manter a tabela alinhada ao salário mínimo vigente.
          </div>
        </div>
      )}

      {activeTab === "salario_minimo" && salarioMinimoAno == null && !isLoading && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg p-4 flex gap-3 text-sm text-amber-800 dark:text-amber-300">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <div>Nenhum salário mínimo cadastrado para {ano}. Cadastre o valor vigente para que o piso do Seguro-Desemprego e a validação salarial usem o valor correto.</div>
        </div>
      )}

      {isCreating && (
        <Card className="mb-6 border-primary/20 shadow-md">
          <CardHeader className="bg-primary/5 pb-4 border-b">
            <CardTitle className="text-lg">
              {activeTab === "salario_minimo" ? "Cadastrar Salário Mínimo" : `Cadastrar Nova Faixa (${activeTab.toUpperCase()})`}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {activeTab === "salario_minimo" ? (
              <SalarioMinimoForm ano={ano} onCancel={() => setIsCreating(false)} />
            ) : (
              <BracketForm 
                tabela={activeTab} 
                ano={ano} 
                onCancel={() => setIsCreating(false)} 
              />
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <Table>
          {activeTab === "salario_minimo" ? (
            <>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Ano</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                    <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                  </TableRow>
                ) : brackets?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center py-8 text-muted-foreground">
                      <div className="flex flex-col items-center gap-2">
                        <FileSpreadsheet className="h-8 w-8 text-muted-foreground/50" />
                        <span>Nenhum salário mínimo cadastrado para este ano</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  brackets?.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-mono font-medium">{b.ano}</TableCell>
                      <TableCell className="font-mono font-bold text-primary">{formatCurrency(b.valorMinimo)}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => handleDelete(b.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </>
          ) : (
            <>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-[80px]">Faixa</TableHead>
                  <TableHead>Valor Inicial</TableHead>
                  <TableHead>Valor Final</TableHead>
                  <TableHead className="text-center">Alíquota (%)</TableHead>
                  <TableHead className="text-right">Dedução (R$)</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array(3).fill(0).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-16 mx-auto" /></TableCell>
                      <TableCell><Skeleton className="h-4 w-24 ml-auto" /></TableCell>
                      <TableCell><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                    </TableRow>
                  ))
                ) : brackets?.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      <div className="flex flex-col items-center gap-2">
                        <FileSpreadsheet className="h-8 w-8 text-muted-foreground/50" />
                        <span>Nenhuma faixa cadastrada para este ano</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  brackets?.sort((a,b) => a.faixaOrdem - b.faixaOrdem).map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="font-mono font-medium">{b.faixaOrdem}ª</TableCell>
                      <TableCell className="font-mono">{formatCurrency(b.valorMinimo)}</TableCell>
                      <TableCell className="font-mono">{b.valorMaximo ? formatCurrency(b.valorMaximo) : "Teto / Máximo"}</TableCell>
                      <TableCell className="text-center font-mono font-bold text-primary">{b.aliquota.toFixed(2)}%</TableCell>
                      <TableCell className="text-right font-mono text-muted-foreground">{formatCurrency(b.deducao)}</TableCell>
                      <TableCell className="text-right">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => handleDelete(b.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </>
          )}
        </Table>
      </Card>
    </div>
  );
}

function SalarioMinimoForm({ ano, onCancel }: { ano: number, onCancel: () => void }) {
  const queryClient = useQueryClient();
  const createBracket = useCreateTaxBracket();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    createBracket.mutate({
      data: {
        tabela: "salario_minimo" as TaxTableType,
        ano,
        faixaOrdem: 1,
        valorMinimo: Number(formData.get("valorMinimo")),
        aliquota: 0,
        deducao: 0,
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/tax-brackets"] });
        onCancel();
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="valorMinimo">Valor do Salário Mínimo em {ano} (R$) *</Label>
          <Input id="valorMinimo" name="valorMinimo" type="number" step="0.01" required />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={createBracket.isPending}>
          {createBracket.isPending ? "Salvando..." : "Salvar"}
        </Button>
      </div>
    </form>
  );
}

function BracketForm({ tabela, ano, onCancel }: { tabela: "inss" | "irrf", ano: number, onCancel: () => void }) {
  const queryClient = useQueryClient();
  const createBracket = useCreateTaxBracket();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    createBracket.mutate({
      data: {
        tabela: tabela as TaxTableType,
        ano: ano,
        faixaOrdem: Number(formData.get("faixaOrdem")),
        valorMinimo: Number(formData.get("valorMinimo")),
        valorMaximo: formData.get("valorMaximo") ? Number(formData.get("valorMaximo")) : undefined,
        aliquota: Number(formData.get("aliquota")),
        deducao: Number(formData.get("deducao")),
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/tax-brackets"] });
        onCancel();
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="space-y-2">
          <Label htmlFor="faixaOrdem">Ordem (Ex: 1) *</Label>
          <Input id="faixaOrdem" name="faixaOrdem" type="number" required min="1" max="10" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="valorMinimo">Valor Inicial (R$) *</Label>
          <Input id="valorMinimo" name="valorMinimo" type="number" step="0.01" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="valorMaximo">Valor Final (Vazio=Teto)</Label>
          <Input id="valorMaximo" name="valorMaximo" type="number" step="0.01" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="aliquota">Alíquota (%) *</Label>
          <Input id="aliquota" name="aliquota" type="number" step="0.01" required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="deducao">Parcela a Deduzir (R$) *</Label>
          <Input id="deducao" name="deducao" type="number" step="0.01" required defaultValue="0" />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={createBracket.isPending}>
          {createBracket.isPending ? "Salvando..." : "Salvar Faixa"}
        </Button>
      </div>
    </form>
  );
}
