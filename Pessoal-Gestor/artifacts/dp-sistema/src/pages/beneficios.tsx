import { useState } from "react";
import { 
  useListBenefits, 
  useCreateBenefit, 
  useDeleteBenefit,
  useListEmployees,
  getListBenefitsQueryKey,
  BenefitTipo
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatCurrency, formatCPF, formatDate } from "@/lib/utils";
import { Heart, Plus, Trash2, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const tipoLabels: Record<string, string> = {
  va: "Vale Alimentação",
  vr: "Vale Refeição",
  vt: "Vale Transporte",
  saude: "Plano de Saúde",
  odonto: "Plano Odontológico",
  seguro_vida: "Seguro de Vida",
  outros: "Outros"
};

export default function Beneficios() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [filterEmployee, setFilterEmployee] = useState<string>("");
  
  const { data: employees } = useListEmployees();
  const { data: benefits, isLoading } = useListBenefits({
    employeeId: filterEmployee ? Number(filterEmployee) : undefined,
  });

  const createMutation = useCreateBenefit();
  const deleteMutation = useDeleteBenefit();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    employeeId: "",
    tipo: "va" as BenefitTipo,
    descricao: "",
    valor: "",
    descontoFuncionario: "0"
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.employeeId) return;

    createMutation.mutate({
      data: {
        employeeId: Number(formData.employeeId),
        tipo: formData.tipo,
        descricao: formData.descricao || undefined,
        valor: Number(formData.valor),
        descontoFuncionario: Number(formData.descontoFuncionario)
      }
    }, {
      onSuccess: () => {
        toast({ title: "Benefício concedido com sucesso" });
        setIsModalOpen(false);
        queryClient.invalidateQueries({ queryKey: getListBenefitsQueryKey() });
        setFormData({ employeeId: "", tipo: "va", descricao: "", valor: "", descontoFuncionario: "0" });
      },
      onError: (err: any) => {
        toast({ title: "Erro", description: err.data?.error || "Falha ao salvar", variant: "destructive" });
      }
    });
  };

  const handleEnd = (id: number) => {
    if (!confirm("Deseja encerrar este benefício? Ele não será mais pago/descontado nas próximas folhas.")) return;
    deleteMutation.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Benefício encerrado" });
        queryClient.invalidateQueries({ queryKey: getListBenefitsQueryKey() });
      }
    });
  };

  const getEmployeeName = (id: number) => {
    return employees?.find(e => e.id === id)?.nome || `ID: ${id}`;
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Benefícios" 
        description="Gestão de vales, planos de saúde e outros auxílios" 
        actions={
          <Button onClick={() => setIsModalOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Conceder Benefício
          </Button>
        }
      />

      <div className="flex mb-6">
        <div className="w-full sm:w-80">
          <Label className="mb-2 block text-xs font-medium text-muted-foreground">Filtrar Funcionário</Label>
          <Select value={filterEmployee} onValueChange={setFilterEmployee}>
            <SelectTrigger className="bg-background">
              <SelectValue placeholder="Todos os funcionários" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Todos</SelectItem>
              {employees?.map(e => (
                <SelectItem key={e.id} value={e.id.toString()}>
                  {e.nome} ({formatCPF(e.cpf)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Funcionário</TableHead>
              <TableHead>Tipo / Descrição</TableHead>
              <TableHead className="text-right">Valor Empresa</TableHead>
              <TableHead className="text-right">Desconto Func.</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(5).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20 ml-auto" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-16 mx-auto rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : !benefits?.length ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Heart className="h-8 w-8 text-muted-foreground/50" />
                    <span>Nenhum benefício ativo encontrado</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              benefits.map((b) => (
                <TableRow key={b.id} className={!b.ativo ? "opacity-60 bg-muted/20" : ""}>
                  <TableCell className="font-medium text-sm">
                    {getEmployeeName(b.employeeId)}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{tipoLabels[b.tipo]}</div>
                    {b.descricao && <div className="text-xs text-muted-foreground mt-0.5">{b.descricao}</div>}
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatCurrency(b.valor)}
                  </TableCell>
                  <TableCell className="text-right text-destructive font-medium">
                    {b.descontoFuncionario > 0 ? formatCurrency(b.descontoFuncionario) : "-"}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={b.ativo ? "success" : "secondary"} className="uppercase text-[10px]">
                      {b.ativo ? "Ativo" : "Encerrado"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {b.ativo && (
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => handleEnd(b.id)}
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive text-xs"
                      >
                        Encerrar
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Conceder Benefício</DialogTitle>
            <DialogDescription>
              Adicione um novo benefício recorrente para o funcionário.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Funcionário *</Label>
              <Select value={formData.employeeId} onValueChange={(v) => setFormData({...formData, employeeId: v})} required>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {employees?.map(e => (
                    <SelectItem key={e.id} value={e.id.toString()}>{e.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tipo de Benefício *</Label>
                <Select value={formData.tipo} onValueChange={(v) => setFormData({...formData, tipo: v as BenefitTipo})}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(tipoLabels).map(([val, label]) => (
                      <SelectItem key={val} value={val}>{label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Descrição / Fornecedor</Label>
                <Input 
                  placeholder="Ex: Sodexo, Unimed Padrão" 
                  value={formData.descricao}
                  onChange={(e) => setFormData({...formData, descricao: e.target.value})}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Custo da Empresa (R$) *</Label>
                <Input 
                  type="number" 
                  step="0.01" 
                  min="0"
                  required
                  value={formData.valor}
                  onChange={(e) => setFormData({...formData, valor: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <Label>Desconto em Folha (R$)</Label>
                <Input 
                  type="number" 
                  step="0.01" 
                  min="0"
                  value={formData.descontoFuncionario}
                  onChange={(e) => setFormData({...formData, descontoFuncionario: e.target.value})}
                />
                <p className="text-[10px] text-muted-foreground">Valor debitado do funcionário</p>
              </div>
            </div>

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createMutation.isPending || !formData.employeeId || !formData.valor}>
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}