import { useState } from "react";
import { 
  useListAsoExams, 
  useCreateAsoExam, 
  useDeleteAsoExam,
  useListOccurrences,
  useCreateOccurrence,
  useDeleteOccurrence,
  useListEmployees,
  getListAsoExamsQueryKey,
  getListOccurrencesQueryKey,
  AsoTipo,
  AsoExamInputResultado,
  OccurrenceTipo
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatDate } from "@/lib/utils";
import { Stethoscope, AlertTriangle, Plus, Trash2, HeartPulse } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

const asoTipoLabels: Record<string, string> = {
  admissional: "Admissional",
  periodico: "Periódico",
  retorno_trabalho: "Retorno ao Trabalho",
  mudanca_funcao: "Mudança de Função",
  demissional: "Demissional"
};

const occTipoLabels: Record<string, string> = {
  advertencia: "Advertência",
  suspensao: "Suspensão",
  elogio: "Elogio",
  falta: "Falta não justificada",
  atestado: "Atestado Médico (Cid)",
  acidente_trabalho: "Acidente de Trabalho (CAT)"
};

export default function Sst() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [filterEmployee, setFilterEmployee] = useState<string>("");
  const employeeIdQuery = filterEmployee ? Number(filterEmployee) : undefined;
  
  const { data: employees } = useListEmployees();
  
  // ASO Queries
  const { data: asos, isLoading: asoLoading } = useListAsoExams({ employeeId: employeeIdQuery });
  const createAso = useCreateAsoExam();
  const deleteAso = useDeleteAsoExam();
  
  // Occurrences Queries
  const { data: occurrences, isLoading: occLoading } = useListOccurrences({ employeeId: employeeIdQuery });
  const createOcc = useCreateOccurrence();
  const deleteOcc = useDeleteOccurrence();

  const [isAsoOpen, setIsAsoOpen] = useState(false);
  const [isOccOpen, setIsOccOpen] = useState(false);
  
  const [asoData, setAsoData] = useState({
    employeeId: "",
    tipo: "periodico" as AsoTipo,
    data: new Date().toISOString().split('T')[0],
    validade: "",
    resultado: "apto" as AsoExamInputResultado,
    medico: "",
    crm: "",
    observacao: ""
  });

  const [occData, setOccData] = useState({
    employeeId: "",
    tipo: "atestado" as OccurrenceTipo,
    data: new Date().toISOString().split('T')[0],
    descricao: ""
  });

  const handleAsoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createAso.mutate({
      data: {
        ...asoData,
        employeeId: Number(asoData.employeeId),
        validade: asoData.validade || undefined,
        medico: asoData.medico || undefined,
        crm: asoData.crm || undefined,
        observacao: asoData.observacao || undefined
      }
    }, {
      onSuccess: () => {
        toast({ title: "ASO registrado" });
        setIsAsoOpen(false);
        queryClient.invalidateQueries({ queryKey: getListAsoExamsQueryKey() });
      }
    });
  };

  const handleOccSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createOcc.mutate({
      data: {
        employeeId: Number(occData.employeeId),
        tipo: occData.tipo,
        data: occData.data,
        descricao: occData.descricao
      }
    }, {
      onSuccess: () => {
        toast({ title: "Ocorrência registrada" });
        setIsOccOpen(false);
        queryClient.invalidateQueries({ queryKey: getListOccurrencesQueryKey() });
        setOccData({ ...occData, descricao: "" });
      }
    });
  };

  const getEmployeeName = (id: number) => employees?.find(e => e.id === id)?.nome || `ID: ${id}`;

  const isVencido = (validade: string | null | undefined) => {
    if (!validade) return false;
    return new Date(validade) < new Date();
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Saúde e Segurança do Trabalho (SST)" 
        description="Controle de atestados de saúde ocupacional, acidentes e ocorrências" 
      />

      <div className="flex mb-2">
        <div className="w-full sm:w-80">
          <Label className="mb-2 block text-xs font-medium text-muted-foreground">Filtrar Funcionário</Label>
          <Select value={filterEmployee} onValueChange={setFilterEmployee}>
            <SelectTrigger className="bg-background">
              <SelectValue placeholder="Todos os funcionários" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Todos</SelectItem>
              {employees?.map(e => (
                <SelectItem key={e.id} value={e.id.toString()}>{e.nome}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Tabs defaultValue="aso" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="aso" className="flex items-center gap-2">
            <HeartPulse className="h-4 w-4" /> Exames ASO
          </TabsTrigger>
          <TabsTrigger value="ocorrencias" className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" /> Ocorrências / Atestados
          </TabsTrigger>
        </TabsList>

        <TabsContent value="aso" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setIsAsoOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> Registrar ASO
            </Button>
          </div>
          <Card>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Funcionário</TableHead>
                  <TableHead>Tipo de Exame</TableHead>
                  <TableHead>Data</TableHead>
                  <TableHead>Validade</TableHead>
                  <TableHead>Resultado</TableHead>
                  <TableHead>Médico Coordenador</TableHead>
                  <TableHead className="text-right"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {asoLoading ? (
                  <TableRow><TableCell colSpan={7} className="h-24"><Skeleton className="h-full w-full" /></TableCell></TableRow>
                ) : !asos?.length ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">Nenhum exame ASO cadastrado</TableCell></TableRow>
                ) : (
                  asos.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-medium">{getEmployeeName(a.employeeId)}</TableCell>
                      <TableCell>{asoTipoLabels[a.tipo]}</TableCell>
                      <TableCell>{formatDate(a.data)}</TableCell>
                      <TableCell>
                        <span className={isVencido(a.validade) ? "text-destructive font-bold flex items-center gap-1" : ""}>
                          {isVencido(a.validade) && <AlertTriangle className="h-3 w-3" />}
                          {a.validade ? formatDate(a.validade) : '-'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={a.resultado === 'apto' ? 'success' : 'destructive'} className="uppercase text-[10px]">
                          {a.resultado}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">
                        {a.medico && <div>Dr(a). {a.medico}</div>}
                        {a.crm && <div className="text-muted-foreground font-mono">CRM: {a.crm}</div>}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10" 
                          onClick={() => {
                            if(confirm("Remover ASO?")) deleteAso.mutate({id: a.id}, {onSuccess: () => queryClient.invalidateQueries({queryKey: getListAsoExamsQueryKey()})})
                          }}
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
        </TabsContent>

        <TabsContent value="ocorrencias" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setIsOccOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> Registrar Ocorrência
            </Button>
          </div>
          <Card>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Data</TableHead>
                  <TableHead>Funcionário</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Descrição / Motivo</TableHead>
                  <TableHead>Registrado Por</TableHead>
                  <TableHead className="text-right"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {occLoading ? (
                  <TableRow><TableCell colSpan={6} className="h-24"><Skeleton className="h-full w-full" /></TableCell></TableRow>
                ) : !occurrences?.length ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground">Nenhuma ocorrência registrada</TableCell></TableRow>
                ) : (
                  occurrences.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="whitespace-nowrap font-medium">{formatDate(o.data)}</TableCell>
                      <TableCell className="font-medium text-sm">{getEmployeeName(o.employeeId)}</TableCell>
                      <TableCell>
                        <Badge variant={o.tipo === 'elogio' ? 'success' : o.tipo === 'atestado' ? 'secondary' : 'destructive'} className="font-normal text-xs">
                          {occTipoLabels[o.tipo]}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[300px] truncate" title={o.descricao}>{o.descricao}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{o.registradoPor || '-'}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10" 
                          onClick={() => {
                            if(confirm("Remover Ocorrência?")) deleteOcc.mutate({id: o.id}, {onSuccess: () => queryClient.invalidateQueries({queryKey: getListOccurrencesQueryKey()})})
                          }}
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
        </TabsContent>
      </Tabs>

      {/* ASO Modal */}
      <Dialog open={isAsoOpen} onOpenChange={setIsAsoOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Registrar Exame ASO</DialogTitle></DialogHeader>
          <form onSubmit={handleAsoSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Funcionário *</Label>
              <Select value={asoData.employeeId} onValueChange={(v) => setAsoData({...asoData, employeeId: v})} required>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>{employees?.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tipo *</Label>
                <Select value={asoData.tipo} onValueChange={(v) => setAsoData({...asoData, tipo: v as AsoTipo})}>
                  <SelectTrigger><SelectValue/></SelectTrigger>
                  <SelectContent>{Object.entries(asoTipoLabels).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Resultado *</Label>
                <Select value={asoData.resultado} onValueChange={(v) => setAsoData({...asoData, resultado: v as AsoExamInputResultado})}>
                  <SelectTrigger><SelectValue/></SelectTrigger>
                  <SelectContent><SelectItem value="apto">Apto</SelectItem><SelectItem value="inapto">Inapto</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Data do Exame *</Label>
                <Input type="date" required value={asoData.data} onChange={e => setAsoData({...asoData, data: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Validade (Data de Vencimento)</Label>
                <Input type="date" value={asoData.validade} onChange={e => setAsoData({...asoData, validade: e.target.value})} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Médico Coordenador / Examinador</Label>
                <Input value={asoData.medico} onChange={e => setAsoData({...asoData, medico: e.target.value})} placeholder="Nome do médico" />
              </div>
              <div className="space-y-2">
                <Label>CRM</Label>
                <Input value={asoData.crm} onChange={e => setAsoData({...asoData, crm: e.target.value})} placeholder="00000-UF" />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsAsoOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createAso.isPending || !asoData.employeeId}>Salvar ASO</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Occurrences Modal */}
      <Dialog open={isOccOpen} onOpenChange={setIsOccOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Registrar Ocorrência / Atestado</DialogTitle></DialogHeader>
          <form onSubmit={handleOccSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Funcionário *</Label>
              <Select value={occData.employeeId} onValueChange={(v) => setOccData({...occData, employeeId: v})} required>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>{employees?.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tipo de Registro *</Label>
                <Select value={occData.tipo} onValueChange={(v) => setOccData({...occData, tipo: v as OccurrenceTipo})}>
                  <SelectTrigger><SelectValue/></SelectTrigger>
                  <SelectContent>{Object.entries(occTipoLabels).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Data do Evento *</Label>
                <Input type="date" required value={occData.data} onChange={e => setOccData({...occData, data: e.target.value})} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Descrição / Motivo / CID *</Label>
              <Textarea required placeholder="Detalhe a ocorrência ou informe o CID/Dias do atestado" value={occData.descricao} onChange={e => setOccData({...occData, descricao: e.target.value})} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsOccOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createOcc.isPending || !occData.employeeId || !occData.descricao}>Salvar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

    </div>
  );
}