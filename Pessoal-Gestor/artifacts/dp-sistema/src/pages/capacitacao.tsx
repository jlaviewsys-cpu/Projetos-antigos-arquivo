import { useState } from "react";
import { 
  useListTrainings, 
  useCreateTraining, 
  useUpdateTraining,
  useListEvaluations,
  useCreateEvaluation,
  useListEmployees,
  useListTrainingParticipants,
  useAddTrainingParticipant,
  useUpdateTrainingParticipant,
  getListTrainingsQueryKey,
  getListEvaluationsQueryKey,
  getListTrainingParticipantsQueryKey,
  TrainingStatus,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatDate } from "@/lib/utils";
import { GraduationCap, Trophy, Plus, CheckCircle2, XCircle, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";

const statusColors: Record<string, "default" | "secondary" | "success" | "destructive"> = {
  planejado: "secondary",
  em_andamento: "default",
  concluido: "success",
  cancelado: "destructive"
};

const statusLabels: Record<string, string> = {
  planejado: "Planejado",
  em_andamento: "Em Andamento",
  concluido: "Concluído",
  cancelado: "Cancelado"
};

export default function Capacitacao() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: employees } = useListEmployees();
  
  // Trainings
  const { data: trainings, isLoading: trainingsLoading } = useListTrainings();
  const createTraining = useCreateTraining();
  const updateTraining = useUpdateTraining();
  
  // Evaluations
  const { data: evals, isLoading: evalsLoading } = useListEvaluations();
  const createEval = useCreateEvaluation();

  // Dialogs
  const [isTrainingOpen, setIsTrainingOpen] = useState(false);
  const [isEvalOpen, setIsEvalOpen] = useState(false);
  
  // Participants Modal
  const [selectedTrainingId, setSelectedTrainingId] = useState<number | null>(null);
  const { data: participants, isLoading: partsLoading } = useListTrainingParticipants(selectedTrainingId || 0, {
    query: { enabled: !!selectedTrainingId, queryKey: getListTrainingParticipantsQueryKey(selectedTrainingId || 0) }
  });
  const addPart = useAddTrainingParticipant();
  const updatePart = useUpdateTrainingParticipant();
  const [newPartId, setNewPartId] = useState("");

  const [tData, setTData] = useState({
    titulo: "",
    descricao: "",
    instrutor: "",
    dataInicio: new Date().toISOString().split('T')[0],
    cargaHoraria: "8"
  });

  const [eData, setEData] = useState({
    employeeId: "",
    periodo: "2024",
    avaliadorNome: "",
    notaProdutividade: 10,
    notaQualidade: 10,
    notaAssiduidade: 10,
    notaEquipe: 10,
    comentarios: ""
  });

  const handleTSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createTraining.mutate({
      data: {
        titulo: tData.titulo,
        descricao: tData.descricao || undefined,
        instrutor: tData.instrutor || undefined,
        dataInicio: tData.dataInicio,
        cargaHoraria: Number(tData.cargaHoraria)
      }
    }, {
      onSuccess: () => {
        toast({ title: "Treinamento criado" });
        setIsTrainingOpen(false);
        queryClient.invalidateQueries({ queryKey: getListTrainingsQueryKey() });
        setTData({...tData, titulo: "", descricao: ""});
      }
    });
  };

  const handleESubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createEval.mutate({
      data: {
        employeeId: Number(eData.employeeId),
        periodo: eData.periodo,
        avaliadorNome: eData.avaliadorNome || undefined,
        notaProdutividade: Number(eData.notaProdutividade),
        notaQualidade: Number(eData.notaQualidade),
        notaAssiduidade: Number(eData.notaAssiduidade),
        notaEquipe: Number(eData.notaEquipe),
        comentarios: eData.comentarios || undefined
      }
    }, {
      onSuccess: () => {
        toast({ title: "Avaliação registrada" });
        setIsEvalOpen(false);
        queryClient.invalidateQueries({ queryKey: getListEvaluationsQueryKey() });
      }
    });
  };

  const changeTStatus = (id: number, status: TrainingStatus) => {
    updateTraining.mutate({ id, data: { status, dataFim: status === 'concluido' ? new Date().toISOString().split('T')[0] : undefined } }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getListTrainingsQueryKey() })
    });
  };

  const getEmpName = (id: number) => employees?.find(e => e.id === id)?.nome || `ID: ${id}`;

  const getMediaColor = (media: number) => {
    if (media >= 8) return "text-success font-bold";
    if (media >= 6) return "text-amber-600 font-bold dark:text-amber-500";
    return "text-destructive font-bold";
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Capacitação e Desempenho" 
        description="Gestão de treinamentos, presenças e avaliações periódicas" 
      />

      <Tabs defaultValue="treinamentos" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="treinamentos" className="flex items-center gap-2">
            <GraduationCap className="h-4 w-4" /> Treinamentos e Cursos
          </TabsTrigger>
          <TabsTrigger value="avaliacoes" className="flex items-center gap-2">
            <Trophy className="h-4 w-4" /> Avaliações de Desempenho
          </TabsTrigger>
        </TabsList>

        {/* TREINAMENTOS */}
        <TabsContent value="treinamentos" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setIsTrainingOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> Novo Treinamento
            </Button>
          </div>
          <Card>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Curso / Titulo</TableHead>
                  <TableHead>Instrutor</TableHead>
                  <TableHead className="text-center">Carga H.</TableHead>
                  <TableHead className="text-center">Data Início</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-right">Gerenciar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {trainingsLoading ? (
                  <TableRow><TableCell colSpan={6}><Skeleton className="h-12 w-full" /></TableCell></TableRow>
                ) : !trainings?.length ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Nenhum treinamento cadastrado</TableCell></TableRow>
                ) : (
                  trainings.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell>
                        <div className="font-bold">{t.titulo}</div>
                        <div className="text-xs text-muted-foreground truncate max-w-[250px]">{t.descricao}</div>
                      </TableCell>
                      <TableCell className="text-sm">{t.instrutor || '-'}</TableCell>
                      <TableCell className="text-center text-sm font-mono">{t.cargaHoraria}h</TableCell>
                      <TableCell className="text-center text-sm">{formatDate(t.dataInicio)}</TableCell>
                      <TableCell className="text-center">
                        <Select 
                          value={t.status} 
                          onValueChange={(v) => changeTStatus(t.id, v as TrainingStatus)}
                        >
                          <SelectTrigger className={`h-7 text-xs w-[130px] mx-auto border-transparent ${t.status === 'concluido' ? 'bg-success/10 text-success-foreground' : t.status === 'em_andamento' ? 'bg-primary/10 text-primary' : 'bg-muted'}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(statusLabels).map(([k,v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => setSelectedTrainingId(t.id)}>
                          <Users className="h-4 w-4 mr-2" />
                          Turma
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {/* AVALIAÇÕES */}
        <TabsContent value="avaliacoes" className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setIsEvalOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> Registrar Avaliação
            </Button>
          </div>
          <Card>
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Funcionário</TableHead>
                  <TableHead>Período</TableHead>
                  <TableHead className="text-center" title="Produtividade">Prod.</TableHead>
                  <TableHead className="text-center" title="Qualidade">Qual.</TableHead>
                  <TableHead className="text-center" title="Assiduidade/Pontualidade">Assid.</TableHead>
                  <TableHead className="text-center" title="Trabalho em Equipe">Equip.</TableHead>
                  <TableHead className="text-center">Média Geral</TableHead>
                  <TableHead>Avaliador</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {evalsLoading ? (
                  <TableRow><TableCell colSpan={8}><Skeleton className="h-12 w-full" /></TableCell></TableRow>
                ) : !evals?.length ? (
                  <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Nenhuma avaliação registrada</TableCell></TableRow>
                ) : (
                  evals.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="font-medium text-sm">
                        {getEmpName(e.employeeId)}
                        {e.comentarios && <div className="text-[10px] text-muted-foreground font-normal truncate max-w-[200px]">"{e.comentarios}"</div>}
                      </TableCell>
                      <TableCell className="font-mono text-sm">{e.periodo}</TableCell>
                      <TableCell className="text-center text-sm">{e.notaProdutividade}</TableCell>
                      <TableCell className="text-center text-sm">{e.notaQualidade}</TableCell>
                      <TableCell className="text-center text-sm">{e.notaAssiduidade}</TableCell>
                      <TableCell className="text-center text-sm">{e.notaEquipe}</TableCell>
                      <TableCell className="text-center">
                        <span className={`text-base ${getMediaColor(e.media)}`}>{Number(e.media).toFixed(1)}</span>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{e.avaliadorNome || '-'}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal Turma / Participantes */}
      <Dialog open={!!selectedTrainingId} onOpenChange={(open) => !open && setSelectedTrainingId(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Turma e Presença</DialogTitle>
            <DialogDescription>
              {trainings?.find(t => t.id === selectedTrainingId)?.titulo}
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex items-center gap-2 py-4 shrink-0 border-b">
            <Select value={newPartId} onValueChange={setNewPartId}>
              <SelectTrigger className="flex-1"><SelectValue placeholder="Selecione um funcionário para matricular" /></SelectTrigger>
              <SelectContent>
                {employees?.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.nome}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button 
              onClick={() => {
                if(!newPartId || !selectedTrainingId) return;
                addPart.mutate({ id: selectedTrainingId, data: { employeeId: Number(newPartId) } }, {
                  onSuccess: () => {
                    toast({ title: "Inscrito com sucesso" });
                    setNewPartId("");
                    queryClient.invalidateQueries({ queryKey: getListTrainingParticipantsQueryKey(selectedTrainingId) });
                  }
                });
              }}
              disabled={!newPartId || addPart.isPending}
            >
              Inscrever
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto min-h-[300px] border rounded-md">
            <Table>
              <TableHeader className="bg-muted sticky top-0 z-10">
                <TableRow>
                  <TableHead>Funcionário</TableHead>
                  <TableHead className="text-center">Presença Confirmada</TableHead>
                  <TableHead className="text-center">Certificado Emitido</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {partsLoading ? (
                  <TableRow><TableCell colSpan={3} className="text-center"><Skeleton className="h-8 w-1/2 mx-auto"/></TableCell></TableRow>
                ) : !participants?.length ? (
                  <TableRow><TableCell colSpan={3} className="text-center py-10 text-muted-foreground">Turma vazia</TableCell></TableRow>
                ) : (
                  participants.map(p => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium text-sm">{getEmpName(p.employeeId)}</TableCell>
                      <TableCell className="text-center">
                        <Checkbox 
                          checked={p.presenca} 
                          onCheckedChange={(c) => updatePart.mutate({
                            id: p.id, data: { presenca: !!c }
                          }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getListTrainingParticipantsQueryKey(selectedTrainingId!) }) })} 
                        />
                      </TableCell>
                      <TableCell className="text-center">
                        <Checkbox 
                          checked={p.certificadoEmitido} 
                          onCheckedChange={(c) => updatePart.mutate({
                            id: p.id, data: { certificadoEmitido: !!c }
                          }, { onSuccess: () => queryClient.invalidateQueries({ queryKey: getListTrainingParticipantsQueryKey(selectedTrainingId!) }) })} 
                        />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Criar Treinamento */}
      <Dialog open={isTrainingOpen} onOpenChange={setIsTrainingOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Planejar Treinamento</DialogTitle></DialogHeader>
          <form onSubmit={handleTSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Título / Nome do Curso *</Label>
              <Input required value={tData.titulo} onChange={e => setTData({...tData, titulo: e.target.value})} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Instrutor / Instituição</Label>
                <Input value={tData.instrutor} onChange={e => setTData({...tData, instrutor: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Carga Horária (h) *</Label>
                <Input type="number" required min="1" value={tData.cargaHoraria} onChange={e => setTData({...tData, cargaHoraria: e.target.value})} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Data de Início *</Label>
              <Input type="date" required value={tData.dataInicio} onChange={e => setTData({...tData, dataInicio: e.target.value})} />
            </div>
            <div className="space-y-2">
              <Label>Descrição</Label>
              <Textarea value={tData.descricao} onChange={e => setTData({...tData, descricao: e.target.value})} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsTrainingOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createTraining.isPending || !tData.titulo}>Salvar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Criar Avaliação */}
      <Dialog open={isEvalOpen} onOpenChange={setIsEvalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Avaliação de Desempenho</DialogTitle></DialogHeader>
          <form onSubmit={handleESubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Funcionário Avaliado *</Label>
              <Select value={eData.employeeId} onValueChange={(v) => setEData({...eData, employeeId: v})} required>
                <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>{employees?.map(e => <SelectItem key={e.id} value={e.id.toString()}>{e.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Período (Ex: 2024, Jan/24) *</Label>
                <Input required value={eData.periodo} onChange={e => setEData({...eData, periodo: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>Avaliador (Seu nome)</Label>
                <Input value={eData.avaliadorNome} onChange={e => setEData({...eData, avaliadorNome: e.target.value})} />
              </div>
            </div>
            
            <div className="bg-muted/30 p-4 rounded-lg border space-y-4">
              <p className="text-xs font-medium text-center text-muted-foreground uppercase tracking-wider mb-2">Notas (0 a 10)</p>
              <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                <div className="space-y-1">
                  <div className="flex justify-between"><Label className="text-xs">Produtividade</Label><span className="text-xs font-bold text-primary">{eData.notaProdutividade}</span></div>
                  <input type="range" min="0" max="10" step="1" className="w-full accent-primary" value={eData.notaProdutividade} onChange={e => setEData({...eData, notaProdutividade: Number(e.target.value)})} />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between"><Label className="text-xs">Qualidade</Label><span className="text-xs font-bold text-primary">{eData.notaQualidade}</span></div>
                  <input type="range" min="0" max="10" step="1" className="w-full accent-primary" value={eData.notaQualidade} onChange={e => setEData({...eData, notaQualidade: Number(e.target.value)})} />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between"><Label className="text-xs">Assiduidade</Label><span className="text-xs font-bold text-primary">{eData.notaAssiduidade}</span></div>
                  <input type="range" min="0" max="10" step="1" className="w-full accent-primary" value={eData.notaAssiduidade} onChange={e => setEData({...eData, notaAssiduidade: Number(e.target.value)})} />
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between"><Label className="text-xs">Trab. Equipe</Label><span className="text-xs font-bold text-primary">{eData.notaEquipe}</span></div>
                  <input type="range" min="0" max="10" step="1" className="w-full accent-primary" value={eData.notaEquipe} onChange={e => setEData({...eData, notaEquipe: Number(e.target.value)})} />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Comentários / Feedback</Label>
              <Textarea value={eData.comentarios} onChange={e => setEData({...eData, comentarios: e.target.value})} />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsEvalOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createEval.isPending || !eData.employeeId}>Gravar Avaliação</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}