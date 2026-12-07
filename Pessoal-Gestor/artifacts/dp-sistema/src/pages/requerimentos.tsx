import { useState } from "react";
import { 
  useListRequerimentos, 
  useCreateRequerimento, 
  useDecideRequerimento,
  useGetMe,
  getListRequerimentosQueryKey,
  RequerimentoTipo,
  RequerimentoStatus
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatDate } from "@/lib/utils";
import { Inbox, Plus, CheckCircle, XCircle, Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

const tipoLabels: Record<string, string> = {
  ferias: "Solicitação de Férias",
  abono: "Abono Pecuniário",
  declaracao: "Declaração de Vínculo",
  alteracao_cadastral: "Alteração Cadastral",
  licenca: "Licença Médica/Prêmio",
  outros: "Outros"
};

const statusColors: Record<string, "warning" | "default" | "success" | "destructive"> = {
  pendente: "warning",
  em_analise: "default",
  aprovado: "success",
  rejeitado: "destructive"
};

const statusLabels: Record<string, string> = {
  pendente: "Pendente",
  em_analise: "Em Análise",
  aprovado: "Aprovado",
  rejeitado: "Rejeitado"
};

export default function Requerimentos() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: user } = useGetMe();
  
  const isServidor = user?.perfil === "servidor";
  // Se servidor, filtra apenas seus proprios requerimentos
  const employeeIdFilter = isServidor && user?.employeeId ? user.employeeId : undefined;
  
  const [filterStatus, setFilterStatus] = useState<string>("todos");
  
  const { data: requerimentos, isLoading } = useListRequerimentos({
    employeeId: employeeIdFilter,
    status: filterStatus === "todos" ? undefined : filterStatus
  });

  const createMutation = useCreateRequerimento();
  const decideMutation = useDecideRequerimento();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isDecideOpen, setIsDecideOpen] = useState(false);
  const [selectedReq, setSelectedReq] = useState<any>(null);
  
  const [createData, setCreateData] = useState({
    tipo: "ferias" as RequerimentoTipo,
    descricao: ""
  });
  
  const [decideData, setDecideData] = useState<{ status: "aprovado" | "rejeitado" | "em_analise"; parecer: string }>({
    status: "aprovado",
    parecer: ""
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.employeeId) {
      toast({ title: "Erro", description: "Seu usuário não está vinculado a um funcionário.", variant: "destructive" });
      return;
    }

    createMutation.mutate({
      data: {
        employeeId: user.employeeId,
        tipo: createData.tipo,
        descricao: createData.descricao
      }
    }, {
      onSuccess: () => {
        toast({ title: "Requerimento enviado com sucesso" });
        setIsCreateOpen(false);
        queryClient.invalidateQueries({ queryKey: getListRequerimentosQueryKey() });
        setCreateData({ tipo: "ferias", descricao: "" });
      }
    });
  };

  const handleDecide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq) return;

    decideMutation.mutate({
      id: selectedReq.id,
      data: {
        status: decideData.status,
        parecer: decideData.parecer || undefined
      }
    }, {
      onSuccess: () => {
        toast({ title: "Requerimento analisado" });
        setIsDecideOpen(false);
        queryClient.invalidateQueries({ queryKey: getListRequerimentosQueryKey() });
      }
    });
  };

  const openDecide = (req: any) => {
    setSelectedReq(req);
    setDecideData({ status: "aprovado", parecer: "" });
    setIsDecideOpen(true);
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Requerimentos Eletrônicos" 
        description="Acompanhamento e solicitação de demandas administrativas" 
        actions={
          user?.employeeId && (
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Novo Requerimento
            </Button>
          )
        }
      />

      <Tabs value={filterStatus} onValueChange={setFilterStatus}>
        <TabsList className="mb-4">
          <TabsTrigger value="todos">Todos</TabsTrigger>
          <TabsTrigger value="pendente">Pendentes</TabsTrigger>
          <TabsTrigger value="em_analise">Em Análise</TabsTrigger>
          <TabsTrigger value="aprovado">Concluídos</TabsTrigger>
        </TabsList>
      </Tabs>

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-[100px]">Data</TableHead>
              {!isServidor && <TableHead>Servidor (ID)</TableHead>}
              <TableHead>Tipo de Solicitação</TableHead>
              <TableHead>Descrição/Motivo</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(4).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  {!isServidor && <TableCell><Skeleton className="h-4 w-32" /></TableCell>}
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-64" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-24 mx-auto rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : !requerimentos?.length ? (
              <TableRow>
                <TableCell colSpan={isServidor ? 5 : 6} className="text-center py-12 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Inbox className="h-8 w-8 text-muted-foreground/50" />
                    <span>Nenhum requerimento encontrado nesta visão.</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              requerimentos.map((req) => (
                <TableRow key={req.id}>
                  <TableCell className="text-sm font-medium">
                    {formatDate(req.createdAt)}
                  </TableCell>
                  {!isServidor && (
                    <TableCell className="text-sm">
                      <span className="font-medium text-primary">#{req.employeeId}</span>
                    </TableCell>
                  )}
                  <TableCell className="font-medium">
                    {tipoLabels[req.tipo] || req.tipo}
                  </TableCell>
                  <TableCell className="text-sm max-w-[300px] truncate" title={req.descricao}>
                    {req.descricao}
                    {req.parecer && (
                      <div className="mt-1 text-[11px] text-muted-foreground border-l-2 pl-2 border-primary italic truncate">
                        Parecer: {req.parecer}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={statusColors[req.status]} className="text-[10px] uppercase">
                      {statusLabels[req.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {!isServidor && (req.status === 'pendente' || req.status === 'em_analise') ? (
                      <Button variant="outline" size="sm" onClick={() => openDecide(req)}>
                        Analisar
                      </Button>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {req.decididoEm ? formatDate(req.decididoEm) : '-'}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Modal Criar (Servidor) */}
      <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Novo Requerimento</DialogTitle>
            <DialogDescription>
              A solicitação será encaminhada para o setor de Recursos Humanos.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Assunto / Tipo *</Label>
              <Select value={createData.tipo} onValueChange={(v) => setCreateData({...createData, tipo: v as RequerimentoTipo})}>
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
              <Label>Detalhamento da Solicitação *</Label>
              <Textarea 
                required
                className="min-h-[120px]"
                placeholder="Descreva as datas, motivos ou necessidades específicas..."
                value={createData.descricao}
                onChange={(e) => setCreateData({...createData, descricao: e.target.value})}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createMutation.isPending || !createData.descricao}>Enviar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Decidir (Gestor/Admin) */}
      <Dialog open={isDecideOpen} onOpenChange={setIsDecideOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Análise de Requerimento</DialogTitle>
            <DialogDescription>
              Sol.: {selectedReq ? tipoLabels[selectedReq.tipo] : ""} (Protocolo #{selectedReq?.id})
            </DialogDescription>
          </DialogHeader>
          {selectedReq && (
            <div className="bg-muted/30 p-3 rounded-md text-sm mb-4 border">
              <strong>Solicitação original:</strong>
              <p className="mt-1 whitespace-pre-wrap">{selectedReq.descricao}</p>
            </div>
          )}
          <form onSubmit={handleDecide} className="space-y-4">
            <div className="space-y-2">
              <Label>Decisão *</Label>
              <Select value={decideData.status} onValueChange={(v: any) => setDecideData({...decideData, status: v})}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="aprovado">Aprovar Deferimento</SelectItem>
                  <SelectItem value="rejeitado">Rejeitar / Indeferir</SelectItem>
                  <SelectItem value="em_analise">Manter em Análise</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Parecer RH / Justificativa</Label>
              <Textarea 
                placeholder="Observações que serão visíveis ao servidor..."
                value={decideData.parecer}
                onChange={(e) => setDecideData({...decideData, parecer: e.target.value})}
              />
            </div>
            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsDecideOpen(false)}>Cancelar</Button>
              <Button 
                type="submit" 
                variant={decideData.status === "rejeitado" ? "destructive" : "default"}
                disabled={decideMutation.isPending}
              >
                Confirmar Decisão
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}