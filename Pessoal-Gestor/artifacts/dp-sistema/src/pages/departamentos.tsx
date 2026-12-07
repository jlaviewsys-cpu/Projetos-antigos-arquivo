import { useState } from "react";
import { useListDepartments, useCreateDepartment, useDeleteDepartment, useListCompanies } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { Plus, Trash2, Edit2, Network } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListDepartmentsQueryKey } from "@workspace/api-client-react";

export default function Departamentos() {
  const [selectedCompanyId, setSelectedCompanyId] = useState<number | undefined>();
  const { data: companies } = useListCompanies();
  const { data: departments, isLoading } = useListDepartments(selectedCompanyId ? { companyId: selectedCompanyId } : {});
  
  const queryClient = useQueryClient();
  const deleteDepartment = useDeleteDepartment();
  const [isCreating, setIsCreating] = useState(false);

  const handleDelete = (id: number) => {
    if (confirm("Tem certeza que deseja remover este departamento?")) {
      deleteDepartment.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListDepartmentsQueryKey(selectedCompanyId ? { companyId: selectedCompanyId } : {}) });
        }
      });
    }
  };

  const getCompanyName = (id: number) => {
    return companies?.find(c => c.id === id)?.razaoSocial || "Empresa Desconhecida";
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Departamentos" 
        description="Organização estrutural e centros de custo" 
        actions={
          <Button onClick={() => setIsCreating(!isCreating)} data-testid="button-new-dept">
            <Plus className="mr-2 h-4 w-4" />
            Novo Departamento
          </Button>
        }
      />

      <div className="flex gap-4 items-center bg-card p-4 rounded-lg border shadow-sm mb-6">
        <Label className="text-muted-foreground whitespace-nowrap">Filtrar por Empresa:</Label>
        <select 
          className="flex h-9 w-full max-w-xs rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          value={selectedCompanyId || ""}
          onChange={(e) => setSelectedCompanyId(e.target.value ? Number(e.target.value) : undefined)}
        >
          <option value="">Todas as empresas</option>
          {companies?.map(c => (
            <option key={c.id} value={c.id}>{c.razaoSocial}</option>
          ))}
        </select>
      </div>

      {isCreating && (
        <Card className="mb-6 border-primary/20 shadow-md">
          <CardHeader className="bg-primary/5 pb-4 border-b">
            <CardTitle className="text-lg">Cadastrar Novo Departamento</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <DeptForm 
              companies={companies || []} 
              onCancel={() => setIsCreating(false)} 
              companyId={selectedCompanyId}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-[80px]">ID</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead>Descrição</TableHead>
              <TableHead>Empresa Vinculada</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(3).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-8" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-16 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : departments?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Network className="h-8 w-8 text-muted-foreground/50" />
                    <span>Nenhum departamento cadastrado</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              departments?.map((dept) => (
                <TableRow key={dept.id}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{dept.id}</TableCell>
                  <TableCell className="font-medium">{dept.nome}</TableCell>
                  <TableCell className="text-muted-foreground">{dept.descricao || "-"}</TableCell>
                  <TableCell className="text-sm">{getCompanyName(dept.companyId)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-primary">
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                        onClick={() => handleDelete(dept.id)}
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

function DeptForm({ companies, onCancel, companyId }: { companies: any[], onCancel: () => void, companyId?: number }) {
  const queryClient = useQueryClient();
  const createDepartment = useCreateDepartment();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    createDepartment.mutate({
      data: {
        companyId: Number(formData.get("companyId")),
        nome: formData.get("nome") as string,
        descricao: formData.get("descricao") as string || undefined,
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListDepartmentsQueryKey() });
        onCancel();
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="companyId">Empresa *</Label>
          <select 
            id="companyId" 
            name="companyId" 
            required 
            defaultValue={companyId || ""}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <option value="">Selecione uma empresa</option>
            {companies.map(c => (
              <option key={c.id} value={c.id}>{c.razaoSocial}</option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="nome">Nome do Departamento *</Label>
          <Input id="nome" name="nome" required placeholder="Ex: Diretoria, RH, Vendas" />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="descricao">Descrição (Opcional)</Label>
          <Input id="descricao" name="descricao" placeholder="Finalidade ou centro de custo" />
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={createDepartment.isPending}>
          {createDepartment.isPending ? "Salvando..." : "Salvar Departamento"}
        </Button>
      </div>
    </form>
  );
}
