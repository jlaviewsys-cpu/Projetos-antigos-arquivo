import { useState, useMemo } from "react";
import { 
  useListVacations, 
  useGozarVacation, 
  useListCompanies,
  type Vacation
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Umbrella, CheckCircle2, AlertTriangle, CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";

export default function Ferias() {
  const { data: companies } = useListCompanies();
  const { data: vacations, isLoading } = useListVacations({});
  
  const [filterCompany, setFilterCompany] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("pendente");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedVacation, setSelectedVacation] = useState<Vacation | null>(null);

  const enhancedVacations = useMemo(() => {
    if (!vacations) return [];
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return vacations.map(v => {
      let diasParaVencer = null;
      let vencida = false;
      
      if (v.status === 'pendente') {
        const limitDate = new Date(v.limiteConcessivo);
        limitDate.setHours(0, 0, 0, 0);
        limitDate.setMinutes(limitDate.getMinutes() + limitDate.getTimezoneOffset());
        
        const diffTime = limitDate.getTime() - today.getTime();
        diasParaVencer = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        vencida = diasParaVencer < 0;
      }

      return {
        ...v,
        diasParaVencer,
        vencida
      };
    });
  }, [vacations]);

  const filteredVacations = useMemo(() => {
    return enhancedVacations.filter(v => {
      if (filterCompany && v.companyId.toString() !== filterCompany) return false;
      if (filterStatus && v.status !== filterStatus) return false;
      return true;
    });
  }, [enhancedVacations, filterCompany, filterStatus]);

  const openGozoModal = (vacation: Vacation) => {
    setSelectedVacation(vacation);
    setIsModalOpen(true);
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Férias" 
        description="Controle de períodos aquisitivos e concessão de férias" 
      />

      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        <div className="w-full sm:w-64">
          <Label className="mb-2 block text-xs font-medium text-muted-foreground">Filtrar por Empresa</Label>
          <select 
            value={filterCompany}
            onChange={(e) => setFilterCompany(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">Todas as empresas</option>
            {companies?.map(c => <option key={c.id} value={c.id}>{c.razaoSocial}</option>)}
          </select>
        </div>
        <div className="w-full sm:w-48">
          <Label className="mb-2 block text-xs font-medium text-muted-foreground">Status</Label>
          <select 
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <option value="">Todos</option>
            <option value="pendente">Pendentes</option>
            <option value="gozada">Gozadas</option>
          </select>
        </div>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Funcionário</TableHead>
              <TableHead>Período Aquisitivo</TableHead>
              <TableHead>Limite Concessivo</TableHead>
              <TableHead className="text-center">Status</TableHead>
              <TableHead className="text-right">Ações / Detalhes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(3).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-32 mt-1" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-24 mx-auto rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : filteredVacations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-12 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <Umbrella className="h-8 w-8 text-muted-foreground/50" />
                    <span>Nenhum período de férias encontrado</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              filteredVacations.map((v) => {
                const company = companies?.find(c => c.id === v.companyId);
                return (
                  <TableRow key={v.id}>
                    <TableCell>
                      <div className="font-medium text-sm">{v.employeeNome}</div>
                      <div className="text-xs text-muted-foreground">{company?.razaoSocial}</div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatDate(v.periodoAquisitivoInicio)} até {formatDate(v.periodoAquisitivoFim)}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm font-medium">{formatDate(v.limiteConcessivo)}</div>
                      {v.status === 'pendente' && v.diasParaVencer !== null && (
                        <div className="text-xs mt-1">
                          {v.vencida ? (
                            <span className="text-destructive font-bold flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" /> Vencido há {Math.abs(v.diasParaVencer)} dias
                            </span>
                          ) : v.diasParaVencer <= 60 ? (
                            <span className="text-amber-600 dark:text-amber-500 font-medium flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" /> Vence em {v.diasParaVencer} dias
                            </span>
                          ) : (
                            <span className="text-muted-foreground">Vence em {v.diasParaVencer} dias</span>
                          )}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge variant={v.status === 'gozada' ? 'success' : v.vencida ? 'destructive' : v.diasParaVencer !== null && v.diasParaVencer <= 60 ? 'warning' : 'secondary'} className="uppercase text-[10px]">
                        {v.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {v.status === 'pendente' ? (
                        <Button variant="outline" size="sm" onClick={() => openGozoModal(v)}>
                          <CalendarDays className="h-4 w-4 mr-2" />
                          Conceder Férias
                        </Button>
                      ) : (
                        <div className="text-xs space-y-1">
                          <div className="text-muted-foreground">
                            Gozo: {formatDate(v.dataInicioGozo)} a {formatDate(v.dataFimGozo)}
                          </div>
                          <div className="font-medium">
                            {formatCurrency(v.valorFerias)} 
                            {v.valorTerco ? ` + 1/3: ${formatCurrency(v.valorTerco)}` : ''}
                          </div>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </Card>

      <ConcederFeriasModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        vacation={selectedVacation} 
      />
    </div>
  );
}

function ConcederFeriasModal({ 
  isOpen, 
  onClose, 
  vacation 
}: { 
  isOpen: boolean; 
  onClose: () => void; 
  vacation: Vacation | null; 
}) {
  const queryClient = useQueryClient();
  const gozoMutation = useGozarVacation();

  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [diasGozados, setDiasGozados] = useState<string>("30");
  const [diasAbono, setDiasAbono] = useState<string>("0");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vacation || !dataInicio || !dataFim || !diasGozados) return;

    gozoMutation.mutate({
      id: vacation.id,
      data: {
        dataInicioGozo: dataInicio,
        dataFimGozo: dataFim,
        diasGozados: Number(diasGozados),
        diasAbono: Number(diasAbono) || undefined
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/vacations"] });
        // Also invalidate dashboard to clear alerts
        queryClient.invalidateQueries({ queryKey: ["/api/dashboard/summary"] });
        onClose();
        // Reset form
        setDataInicio("");
        setDataFim("");
        setDiasGozados("30");
        setDiasAbono("0");
      }
    });
  };

  if (!vacation) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[450px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>Conceder Férias</DialogTitle>
            <DialogDescription>
              {vacation.employeeNome} — Período: {formatDate(vacation.periodoAquisitivoInicio)} a {formatDate(vacation.periodoAquisitivoFim)}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="dataInicio">Início do Gozo *</Label>
              <Input 
                id="dataInicio" 
                type="date" 
                value={dataInicio}
                onChange={e => setDataInicio(e.target.value)}
                className="mt-1 text-sm" 
                required 
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="dataFim">Fim do Gozo *</Label>
              <Input 
                id="dataFim" 
                type="date" 
                value={dataFim}
                onChange={e => setDataFim(e.target.value)}
                className="mt-1 text-sm" 
                required 
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="diasGozados">Dias Gozados *</Label>
              <Input 
                id="diasGozados" 
                type="number"
                min="1"
                max="30"
                value={diasGozados}
                onChange={e => setDiasGozados(e.target.value)}
                className="mt-1 text-sm" 
                required 
              />
              <p className="text-[10px] text-muted-foreground mt-1">Normalmente 30, 20 ou 15</p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <Label htmlFor="diasAbono">Abono Pecuniário (Dias)</Label>
              <Input 
                id="diasAbono" 
                type="number"
                min="0"
                max="10"
                value={diasAbono}
                onChange={e => setDiasAbono(e.target.value)}
                className="mt-1 text-sm" 
              />
              <p className="text-[10px] text-muted-foreground mt-1">Venda de férias (máx 10)</p>
            </div>
            
            {vacation.status === 'pendente' && vacation.limiteConcessivo && (
               <div className="col-span-2 bg-muted p-3 rounded-md mt-2 flex items-start gap-2">
                 <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                 <div className="text-xs">
                   Prazo máximo para concessão: <strong>{formatDate(vacation.limiteConcessivo)}</strong>.
                   Se o gozo iniciar após esta data, as férias serão pagas em dobro pelo sistema.
                 </div>
               </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={gozoMutation.isPending}>
              {gozoMutation.isPending ? "Registrando..." : "Registrar Férias"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
