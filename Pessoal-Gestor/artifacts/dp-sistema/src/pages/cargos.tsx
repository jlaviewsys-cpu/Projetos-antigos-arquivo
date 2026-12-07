import { useState } from "react";
import { useListPositions, useCreatePosition, useDeletePosition } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatCurrency } from "@/lib/utils";
import { Plus, Trash2, Edit2, Briefcase } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListPositionsQueryKey } from "@workspace/api-client-react";

export default function Cargos() {
  const { data: positions, isLoading } = useListPositions();
  const queryClient = useQueryClient();
  const deletePosition = useDeletePosition();
  const [isCreating, setIsCreating] = useState(false);

  const handleDelete = (id: number) => {
    if (confirm("Tem certeza que deseja remover este cargo?")) {
      deletePosition.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListPositionsQueryKey() });
        }
      });
    }
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Cargos e Funções" 
        description="Tabela de cargos, salários-base e CBO" 
        actions={
          <Button onClick={() => setIsCreating(!isCreating)} data-testid="button-new-position">
            <Plus className="mr-2 h-4 w-4" />
            Novo Cargo
          </Button>
        }
      />

      {isCreating && (
        <Card className="mb-6 border-primary/20 shadow-md">
          <CardHeader className="bg-primary/5 pb-4 border-b">
            <CardTitle className="text-lg">Cadastrar Novo Cargo</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <PositionForm onCancel={() => setIsCreating(false)} />
          </CardContent>
        </Card>
      )}

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-[80px]">ID</TableHead>
              <TableHead>CBO</TableHead>
              <TableHead>Nome do Cargo</TableHead>
              <TableHead>Salário Base</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(3).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-16 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : positions?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Briefcase className="h-8 w-8 text-muted-foreground/50" />
                    <span>Nenhum cargo cadastrado</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              positions?.map((pos) => (
                <TableRow key={pos.id}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{pos.id}</TableCell>
                  <TableCell className="font-mono text-sm tracking-widest">{pos.cbo}</TableCell>
                  <TableCell>
                    <div className="font-medium">{pos.nome}</div>
                    {pos.descricao && <div className="text-xs text-muted-foreground">{pos.descricao}</div>}
                  </TableCell>
                  <TableCell className="font-mono">{formatCurrency(pos.salarioBase)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary">
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleDelete(pos.id)}
                      >
                        <Trash2 className="h-4 w-4" />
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

function PositionForm({ onCancel }: { onCancel: () => void }) {
  const queryClient = useQueryClient();
  const createPosition = useCreatePosition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const salarioBase = parseFloat((formData.get("salarioBase") as string).replace(/\D/g, '')) / 100;
    
    createPosition.mutate({
      data: {
        nome: formData.get("nome") as string,
        cbo: formData.get("cbo") as string,
        descricao: formData.get("descricao") as string || undefined,
        salarioBase: salarioBase,
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListPositionsQueryKey() });
        onCancel();
      }
    });
  };

  const handleCurrencyInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.replace(/\D/g, "");
    if (value === "") value = "0";
    const floatValue = parseFloat(value) / 100;
    e.target.value = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(floatValue);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="nome">Nome do Cargo *</Label>
          <Input id="nome" name="nome" required placeholder="Ex: Analista de Sistemas Pleno" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="cbo">CBO *</Label>
          <Input id="cbo" name="cbo" required placeholder="0000-00" maxLength={8} className="font-mono" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="salarioBase">Salário Base (R$) *</Label>
          <Input 
            id="salarioBase" 
            name="salarioBase" 
            required 
            placeholder="R$ 0,00"
            onChange={handleCurrencyInput}
            className="font-mono"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="descricao">Descrição (Opcional)</Label>
          <Input id="descricao" name="descricao" placeholder="Atividades principais" />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={createPosition.isPending}>
          {createPosition.isPending ? "Salvando..." : "Salvar Cargo"}
        </Button>
      </div>
    </form>
  );
}
