import { useState } from "react";
import { useListEsocialEvents, useCreateEsocialEvent, useSendEsocialEvent, useListCompanies, useGetDashboardSummary } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatDate } from "@/lib/utils";
import { FileText, Plus, AlertTriangle, CloudRain, CheckCircle2, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useQueryClient } from "@tanstack/react-query";
import { Label } from "@/components/ui/label";
import { type EsocialEventoTipo } from "@workspace/api-client-react";

export default function Esocial() {
  const { data: companies } = useListCompanies();
  const { data: eventos, isLoading } = useListEsocialEvents({});
  const { data: summary } = useGetDashboardSummary({});
  const queryClient = useQueryClient();
  const [isCreating, setIsCreating] = useState(false);
  const sendEvent = useSendEsocialEvent();

  const [sendError, setSendError] = useState<{ id: number; mensagem: string } | null>(null);

  const handleSend = (id: number) => {
    setSendError(null);
    sendEvent.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/esocial"] });
      },
      onError: (err: any) => {
        setSendError({ id, mensagem: err?.data?.error || err?.message || "Falha ao transmitir o evento." });
        queryClient.invalidateQueries({ queryKey: ["/api/esocial"] });
      },
    });
  };

  const getCompanyName = (id: number) => {
    return companies?.find(c => c.id === id)?.razaoSocial || "Empresa Desconhecida";
  };

  const getEventName = (tipo: string) => {
    const map: Record<string, string> = {
      's1000_info_empregador': 'S-1000 Info. Empregador',
      's1200_remuneracao': 'S-1200 Remuneração',
      's1210_pagamentos': 'S-1210 Pagamentos',
      's2200_admissao': 'S-2200 Admissão',
      's2220_exame_medico': 'S-2220 Exame Médico',
      's2299_demissao': 'S-2299 Desligamento'
    };
    return map[tipo] || tipo;
  };

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Eventos eSocial" 
        description="Mensageria e fila de eventos para o governo" 
        actions={
          <Button onClick={() => setIsCreating(!isCreating)}>
            <Plus className="mr-2 h-4 w-4" />
            Novo Evento Avulso
          </Button>
        }
      />

      {summary?.certificadosAlerta && summary.certificadosAlerta.length > 0 && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg p-4 flex gap-3 text-sm text-amber-800 dark:text-amber-300 shadow-sm">
          <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="w-full">
            <strong className="block mb-2 text-base">Atenção: A transmissão requer Certificado Digital A1 válido</strong>
            <div className="space-y-2">
              {summary.certificadosAlerta.map((cert) => (
                <div key={cert.companyId} className="flex flex-col sm:flex-row sm:items-center justify-between bg-white/50 dark:bg-black/20 p-2 rounded border border-amber-100 dark:border-amber-900/50">
                  <span className="font-medium">{cert.companyNome}</span>
                  <div className="flex items-center gap-2 mt-1 sm:mt-0">
                    <span className="text-xs opacity-80">Validade: {formatDate(cert.validade)}</span>
                    <Badge variant={cert.vencido ? "destructive" : "outline"} className={!cert.vencido ? "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900 dark:text-amber-400 dark:border-amber-700" : ""}>
                      {cert.vencido ? `Vencido há ${Math.abs(cert.diasParaVencer)} dias` : `Vence em ${cert.diasParaVencer} dias`}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg p-4 flex gap-3 text-sm text-blue-800 dark:text-blue-300">
        <AlertTriangle className="h-5 w-5 shrink-0" />
        <div>
          <strong className="block mb-1">Transmissão real ao webservice do eSocial</strong>
          Ao transmitir, o XML do evento é assinado digitalmente (XMLDSig) com o certificado A1 cadastrado na empresa e enviado via SOAP/mTLS ao webservice oficial do eSocial (Produção Restrita ou Produção, conforme configurado em Empresas). Empresas sem certificado A1 cadastrado não podem transmitir.
        </div>
      </div>

      {isCreating && (
        <Card className="mb-6 border-primary/20 shadow-md">
          <CardHeader className="bg-primary/5 pb-4 border-b">
            <CardTitle className="text-lg">Gerar Evento Manualmente</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <EventForm companies={companies || []} onCancel={() => setIsCreating(false)} />
          </CardContent>
        </Card>
      )}

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead>Evento</TableHead>
              <TableHead>Empresa</TableHead>
              <TableHead>Referência / Funcionário</TableHead>
              <TableHead className="text-center">Protocolo</TableHead>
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
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24 mx-auto" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-20 mx-auto rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-24 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : eventos?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <CloudRain className="h-8 w-8 text-muted-foreground/50" />
                    <span>Fila do eSocial vazia</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              eventos?.map((ev) => (
                <TableRow key={ev.id}>
                  <TableCell>
                    <div className="font-bold text-sm text-primary">{getEventName(ev.tipo)}</div>
                    <div className="text-xs text-muted-foreground">Criado em {formatDate(ev.createdAt)}</div>
                  </TableCell>
                  <TableCell className="text-sm font-medium">{getCompanyName(ev.companyId)}</TableCell>
                  <TableCell>
                    {ev.employeeNome && <div className="text-sm">{ev.employeeNome}</div>}
                    {ev.competencia && <div className="text-xs text-muted-foreground font-mono">Comp: {ev.competencia}</div>}
                  </TableCell>
                  <TableCell className="text-center font-mono text-xs">
                    {ev.protocolo || <span className="text-muted-foreground">-</span>}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge 
                      variant={ev.status === 'enviado' ? 'success' : ev.status === 'erro' ? 'destructive' : 'secondary'} 
                      className="uppercase text-[10px]"
                    >
                      {ev.status}
                    </Badge>
                    {(ev.status === 'erro' && ev.mensagemErro) && (
                      <div className="text-[11px] text-destructive mt-1 max-w-[220px] mx-auto">{ev.mensagemErro}</div>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {ev.status === 'enviado' ? (
                      <Button variant="outline" size="sm" className="text-success hover:text-success hover:bg-success/10 border-success/20">
                        <CheckCircle2 className="h-4 w-4 mr-2" /> Protocolo
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => handleSend(ev.id)} disabled={sendEvent.isPending}>
                        Transmitir
                      </Button>
                    )}
                    {sendError?.id === ev.id && (
                      <div className="text-[11px] text-destructive mt-1 max-w-[220px] text-right">{sendError.mensagem}</div>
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

function EventForm({ companies, onCancel }: { companies: any[], onCancel: () => void }) {
  const queryClient = useQueryClient();
  const createEvent = useCreateEsocialEvent();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    createEvent.mutate({
      data: {
        companyId: Number(formData.get("companyId")),
        tipo: formData.get("tipo") as EsocialEventoTipo,
        competencia: formData.get("competencia") as string || undefined,
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/esocial"] });
        onCancel();
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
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
        <div className="space-y-2">
          <Label>Tipo de Evento *</Label>
          <select 
            name="tipo" 
            required 
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring font-mono"
          >
            <option value="s1000_info_empregador">S-1000 Informações do Empregador</option>
            <option value="s1200_remuneracao">S-1200 Remuneração Mensal</option>
            <option value="s1210_pagamentos">S-1210 Pagamentos</option>
          </select>
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={createEvent.isPending}>
          Colocar na Fila
        </Button>
      </div>
    </form>
  );
}
