import { useState } from "react";
import { useListGuias, useCreateGuia, useGenerateGuia, useListCompanies } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatCurrency, formatCompetencia, formatDate } from "@/lib/utils";
import { Landmark, Plus, FileText, Send, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { type GuiaTipo } from "@workspace/api-client-react";

export default function Guias() {
  const { data: companies } = useListCompanies();
  const { data: guias, isLoading } = useListGuias({});
  const queryClient = useQueryClient();
  const [isCreating, setIsCreating] = useState(false);
  const generateGuia = useGenerateGuia();

  const handleGenerate = (id: number) => {
    generateGuia.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/guias"] });
      }
    });
  };

  const getCompanyName = (id: number) => {
    return companies?.find(c => c.id === id)?.razaoSocial || "Empresa Desconhecida";
  };

  const getGuiaLabel = (tipo: string) => {
    if (tipo === 'dctfweb') return 'DCTFWeb (INSS)';
    if (tipo === 'fgts_digital') return 'FGTS Digital';
    if (tipo === 'seguro_desemprego') return 'Seguro-Desemprego';
    return tipo.replace('_', ' ');
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Guias de Recolhimento" 
        description="Gestão de DCTFWeb, FGTS Digital e DARF" 
        actions={
          <Button onClick={() => setIsCreating(!isCreating)}>
            <Plus className="mr-2 h-4 w-4" />
            Apuração Manual
          </Button>
        }
      />

      <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg p-4 flex gap-3 text-sm text-blue-800 dark:text-blue-300">
        <AlertTriangle className="h-5 w-5 shrink-0" />
        <div>
          <strong className="block mb-1">Aviso sobre Transmissão:</strong>
          Como este ambiente não possui certificado digital A1/A3 configurado, a ação de "Gerar" irá apenas simular o arquivo e criar um código de barras para pagamento. A transmissão oficial no portal do e-CAC/FGTS Digital deve ser feita manualmente pelo contador responsável.
        </div>
      </div>

      {isCreating && (
        <Card className="mb-6 border-primary/20 shadow-md">
          <CardHeader className="bg-primary/5 pb-4 border-b">
            <CardTitle className="text-lg">Nova Apuração de Guia</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <GuiaForm companies={companies || []} onCancel={() => setIsCreating(false)} />
          </CardContent>
        </Card>
      )}

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Tipo / Competência</TableHead>
              <TableHead>Empresa</TableHead>
              <TableHead>Vencimento</TableHead>
              <TableHead className="text-right">Valor</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(3).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-8 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24 ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-20 mx-auto rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : guias?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Landmark className="h-8 w-8 text-muted-foreground/50" />
                    <span>Nenhuma guia apurada</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              guias?.map((g) => (
                <TableRow key={g.id}>
                  <TableCell>
                    <div className="font-bold text-sm uppercase tracking-wider">{getGuiaLabel(g.tipo)}</div>
                    <div className="text-muted-foreground text-xs font-mono">{formatCompetencia(g.competencia)}</div>
                  </TableCell>
                  <TableCell className="text-sm">{getCompanyName(g.companyId)}</TableCell>
                  <TableCell className="text-sm font-mono">{formatDate(g.dataVencimento)}</TableCell>
                  <TableCell className="text-right font-mono font-medium">
                    {g.valor ? formatCurrency(g.valor) : <span className="text-muted-foreground text-xs">Não apurado</span>}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={g.status === 'pendente' ? 'secondary' : g.status === 'gerada' ? 'default' : 'success'} className="uppercase text-[10px]">
                      {g.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {g.status === 'pendente' ? (
                      <Button size="sm" onClick={() => handleGenerate(g.id)} disabled={generateGuia.isPending}>
                        Gerar Guia
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm">
                        <FileText className="h-4 w-4 mr-2" /> PDF
                      </Button>
                    )}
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

function GuiaForm({ companies, onCancel }: { companies: any[], onCancel: () => void }) {
  const queryClient = useQueryClient();
  const createGuia = useCreateGuia();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    createGuia.mutate({
      data: {
        companyId: Number(formData.get("companyId")),
        tipo: formData.get("tipo") as GuiaTipo,
        competencia: formData.get("competencia") as string,
        dataVencimento: formData.get("dataVencimento") as string || undefined,
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/guias"] });
        onCancel();
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="space-y-2 md:col-span-2">
          <Label>Empresa *</Label>
          <select 
            name="companyId" 
            required 
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Selecione...</option>
            {companies.map(c => <option key={c.id} value={c.id}>{c.razaoSocial}</option>)}
          </select>
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label>Tipo de Guia *</Label>
          <select 
            name="tipo" 
            required 
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="dctfweb">DCTFWeb (INSS)</option>
            <option value="fgts_digital">FGTS Digital</option>
          </select>
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label>Competência (YYYY-MM) *</Label>
          <Input name="competencia" required placeholder="2023-10" pattern="\d{4}-\d{2}" className="font-mono" />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label>Data de Vencimento</Label>
          <Input name="dataVencimento" type="date" />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={createGuia.isPending}>
          Adicionar à Fila de Apuração
        </Button>
      </div>
    </form>
  );
}
