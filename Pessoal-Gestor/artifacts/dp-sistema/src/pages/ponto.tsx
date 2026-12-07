import { useState } from "react";
import { 
  useListTimeEntries, 
  useCreateTimeEntry, 
  useDeleteTimeEntry,
  useImportRepFile,
  useListEmployees,
  getListTimeEntriesQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatCPF } from "@/lib/utils";
import { Clock, Plus, Upload, Trash2, Calendar, FileText, Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export default function Ponto() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const now = new Date();
  const defaultCompetencia = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  
  const [filterEmployee, setFilterEmployee] = useState<string>("");
  const [filterCompetencia, setFilterCompetencia] = useState<string>(defaultCompetencia);
  
  const { data: employees } = useListEmployees();
  
  const { data: timeEntries, isLoading } = useListTimeEntries({
    employeeId: filterEmployee ? Number(filterEmployee) : undefined,
    competencia: filterCompetencia || undefined
  });

  const createMutation = useCreateTimeEntry();
  const deleteMutation = useDeleteTimeEntry();
  const importMutation = useImportRepFile();

  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  
  // Manual Entry Form State
  const [manualEmployeeId, setManualEmployeeId] = useState("");
  const [manualData, setManualData] = useState("");
  const [manualEntrada, setManualEntrada] = useState("");
  const [manualSaidaAlmoco, setManualSaidaAlmoco] = useState("");
  const [manualVoltaAlmoco, setManualVoltaAlmoco] = useState("");
  const [manualSaida, setManualSaida] = useState("");
  const [manualObs, setManualObservacao] = useState("");
  
  // Import Form State
  const [importFileText, setImportFileText] = useState("");

  const handleCreateManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualEmployeeId || !manualData) return;

    createMutation.mutate({
      data: {
        employeeId: Number(manualEmployeeId),
        data: manualData,
        entrada: manualEntrada || undefined,
        saidaAlmoco: manualSaidaAlmoco || undefined,
        voltaAlmoco: manualVoltaAlmoco || undefined,
        saida: manualSaida || undefined,
        observacao: manualObs || undefined
      }
    }, {
      onSuccess: () => {
        toast({ title: "Ponto registrado com sucesso" });
        setIsManualModalOpen(false);
        queryClient.invalidateQueries({ queryKey: getListTimeEntriesQueryKey() });
        
        // Reset
        setManualData("");
        setManualEntrada("");
        setManualSaidaAlmoco("");
        setManualVoltaAlmoco("");
        setManualSaida("");
        setManualObservacao("");
      },
      onError: (err: any) => {
        toast({ title: "Erro ao registrar ponto", description: err.data?.error || "Erro desconhecido", variant: "destructive" });
      }
    });
  };

  const handleDelete = (id: number) => {
    if (!confirm("Remover este registro?")) return;
    deleteMutation.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Registro removido" });
        queryClient.invalidateQueries({ queryKey: getListTimeEntriesQueryKey() });
      }
    });
  };

  const handleImport = () => {
    if (!importFileText) {
      toast({ title: "Erro", description: "O conteúdo do arquivo é obrigatório", variant: "destructive" });
      return;
    }
    
    importMutation.mutate({
      data: { conteudo: importFileText }
    }, {
      onSuccess: (res) => {
        toast({ 
          title: "Importação concluída", 
          description: `${res.importados} registros importados. ${res.ignorados} ignorados.`
        });
        setIsImportModalOpen(false);
        setImportFileText("");
        queryClient.invalidateQueries({ queryKey: getListTimeEntriesQueryKey() });
      },
      onError: (err: any) => {
        toast({ title: "Erro na importação", description: err.data?.error || "Verifique o formato AFD", variant: "destructive" });
      }
    });
  };

  const getEmployeeName = (id: number) => {
    return employees?.find(e => e.id === id)?.nome || `ID: ${id}`;
  };

  const formatHours = (hours: number | null | undefined) => {
    if (hours == null) return "-";
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Ponto e Frequência" 
        description="Gestão de jornadas de trabalho, importação de REP e lançamentos manuais" 
        actions={
          <>
            <Button variant="outline" onClick={() => setIsImportModalOpen(true)}>
              <Upload className="mr-2 h-4 w-4" />
              Importar AFD
            </Button>
            <Button onClick={() => setIsManualModalOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Lançamento Manual
            </Button>
          </>
        }
      />

      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="w-full sm:w-80">
          <Label className="mb-2 block text-xs font-medium text-muted-foreground">Funcionário</Label>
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
        <div className="w-full sm:w-48">
          <Label className="mb-2 block text-xs font-medium text-muted-foreground">Competência (Mês/Ano)</Label>
          <Input 
            type="month" 
            value={filterCompetencia}
            onChange={(e) => setFilterCompetencia(e.target.value)}
            className="bg-background"
          />
        </div>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Data</TableHead>
              <TableHead>Funcionário</TableHead>
              <TableHead className="text-center">Entrada</TableHead>
              <TableHead className="text-center">Saída (Almoço)</TableHead>
              <TableHead className="text-center">Retorno</TableHead>
              <TableHead className="text-center">Saída</TableHead>
              <TableHead className="text-center">Total</TableHead>
              <TableHead className="text-center">Origem</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(5).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-48" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-12 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : !timeEntries?.length ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-12 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Clock className="h-8 w-8 text-muted-foreground/50" />
                    <span>Nenhum registro de ponto encontrado no período</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              timeEntries.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">
                    {t.data.split('-').reverse().join('/')}
                  </TableCell>
                  <TableCell className="text-sm">
                    {getEmployeeName(t.employeeId)}
                    {t.observacao && (
                      <div className="text-[10px] text-muted-foreground mt-0.5 truncate max-w-[200px]" title={t.observacao}>
                        Obs: {t.observacao}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-center font-mono text-sm">{t.entrada?.slice(0,5) || '-'}</TableCell>
                  <TableCell className="text-center font-mono text-sm text-muted-foreground">{t.saidaAlmoco?.slice(0,5) || '-'}</TableCell>
                  <TableCell className="text-center font-mono text-sm text-muted-foreground">{t.voltaAlmoco?.slice(0,5) || '-'}</TableCell>
                  <TableCell className="text-center font-mono text-sm">{t.saida?.slice(0,5) || '-'}</TableCell>
                  <TableCell className="text-center font-bold text-sm">
                    {formatHours(t.horasTrabalhadas)}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={t.origem === 'REP' ? 'default' : 'secondary'} className="text-[10px] uppercase">
                      {t.origem}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      onClick={() => handleDelete(t.id)}
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      title="Excluir"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Modal Manual */}
      <Dialog open={isManualModalOpen} onOpenChange={setIsManualModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>Lançamento Manual</DialogTitle>
            <DialogDescription>
              Registre marcações faltantes ou justifique faltas/atrasos.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateManual} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Funcionário *</Label>
              <Select value={manualEmployeeId} onValueChange={setManualEmployeeId} required>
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
                <Label>Data da Marcação *</Label>
                <Input 
                  type="date" 
                  value={manualData} 
                  onChange={(e) => setManualData(e.target.value)} 
                  required 
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-4 bg-muted/30 p-3 rounded-lg border">
              <div className="space-y-2">
                <Label className="text-xs">Entrada</Label>
                <Input type="time" value={manualEntrada} onChange={(e) => setManualEntrada(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">S. Almoço</Label>
                <Input type="time" value={manualSaidaAlmoco} onChange={(e) => setManualSaidaAlmoco(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">R. Almoço</Label>
                <Input type="time" value={manualVoltaAlmoco} onChange={(e) => setManualVoltaAlmoco(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Saída</Label>
                <Input type="time" value={manualSaida} onChange={(e) => setManualSaida(e.target.value)} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Justificativa / Observação</Label>
              <Input 
                placeholder="Ex: Esquecimento, Falta justificada por atestado..."
                value={manualObs} 
                onChange={(e) => setManualObservacao(e.target.value)} 
              />
            </div>

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsManualModalOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createMutation.isPending || !manualEmployeeId || !manualData}>
                Salvar Lançamento
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Import AFD */}
      <Dialog open={isImportModalOpen} onOpenChange={setIsImportModalOpen}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle>Importar Arquivo AFD</DialogTitle>
            <DialogDescription>
              Cole o conteúdo do arquivo AFD (Portaria 671) gerado pelo Relógio de Ponto Eletrônico (REP).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Conteúdo do Arquivo Texto (TXT)</Label>
              <Textarea 
                placeholder="00000000000130820230800..."
                className="font-mono text-xs min-h-[200px]"
                value={importFileText}
                onChange={(e) => setImportFileText(e.target.value)}
              />
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                <FileText className="h-3 w-3" />
                Dica: Abra o arquivo do REP no Bloco de Notas, copie tudo (Ctrl+A, Ctrl+C) e cole aqui (Ctrl+V).
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsImportModalOpen(false)}>Cancelar</Button>
            <Button onClick={handleImport} disabled={importMutation.isPending || !importFileText}>
              Processar Importação
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}