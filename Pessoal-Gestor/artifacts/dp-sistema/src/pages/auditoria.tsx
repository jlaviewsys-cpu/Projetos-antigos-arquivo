import { useState } from "react";
import { useListAuditLogs } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Skeleton } from "@/components/shared";
import { formatDate } from "@/lib/utils";
import { ShieldAlert, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const actionColors: Record<string, "default" | "secondary" | "success" | "destructive" | "warning"> = {
  CREATE: "success",
  UPDATE: "warning",
  DELETE: "destructive",
  LOGIN: "default",
  EXPORT: "secondary",
};

export default function Auditoria() {
  const [filterAcao, setFilterAcao] = useState<string>("all");
  const [filterEntidade, setFilterEntidade] = useState<string>("all");
  
  const { data: logs, isLoading } = useListAuditLogs({
    acao: filterAcao !== "all" ? filterAcao : undefined,
    entidade: filterEntidade !== "all" ? filterEntidade : undefined
  });

  return (
    <div className="p-8 space-y-6">
      <PageHeader 
        title="Trilha de Auditoria" 
        description="Monitoramento imutável de todas as ações e mutações no sistema" 
      />

      <div className="flex flex-col sm:flex-row gap-4 mb-6 bg-card p-4 rounded-lg border shadow-sm">
        <div className="w-full sm:w-48 space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Ação Realizada</label>
          <Select value={filterAcao} onValueChange={setFilterAcao}>
            <SelectTrigger><SelectValue placeholder="Todas as ações" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as ações</SelectItem>
              <SelectItem value="LOGIN">Autenticação (LOGIN)</SelectItem>
              <SelectItem value="CREATE">Criação (CREATE)</SelectItem>
              <SelectItem value="UPDATE">Alteração (UPDATE)</SelectItem>
              <SelectItem value="DELETE">Exclusão (DELETE)</SelectItem>
              <SelectItem value="EXPORT">Exportação (EXPORT)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="w-full sm:w-48 space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Módulo / Entidade</label>
          <Input 
            placeholder="Ex: users, folha..." 
            value={filterEntidade === 'all' ? '' : filterEntidade}
            onChange={(e) => setFilterEntidade(e.target.value || 'all')}
          />
        </div>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-[180px]">Data/Hora</TableHead>
              <TableHead>Usuário</TableHead>
              <TableHead className="w-[120px]">Ação</TableHead>
              <TableHead>Entidade/ID</TableHead>
              <TableHead>IP Origem</TableHead>
              <TableHead className="w-[350px]">Detalhes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array(10).fill(0).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-6 w-20 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-full" /></TableCell>
                </TableRow>
              ))
            ) : !logs?.length ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-16 text-muted-foreground">
                  <div className="flex flex-col items-center gap-2">
                    <ShieldAlert className="h-10 w-10 text-muted-foreground/30 mb-2" />
                    <span>Nenhum registro de auditoria encontrado para os filtros atuais.</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              logs.map((log) => {
                const date = new Date(log.createdAt);
                const timeString = date.toLocaleTimeString('pt-BR');
                const dateString = date.toLocaleDateString('pt-BR');

                return (
                  <TableRow key={log.id} className="text-xs">
                    <TableCell className="font-mono text-muted-foreground">
                      <span className="text-foreground">{dateString}</span> <span className="opacity-70">{timeString}</span>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-sm text-foreground">{log.userNome || 'Sistema'}</div>
                      <div className="text-[10px] text-muted-foreground opacity-70">UID: {log.userId || '-'}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={actionColors[log.acao] || "outline"} className="text-[10px] font-bold tracking-widest uppercase">
                        {log.acao}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono">
                      <span className="text-primary">{log.entidade}</span>
                      {log.entidadeId && <span className="text-muted-foreground"> #{log.entidadeId}</span>}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-muted-foreground">
                      {log.ip || '-'}
                    </TableCell>
                    <TableCell>
                      <div className="truncate max-w-[350px] font-mono text-[11px]" title={log.detalhes || ''}>
                        {log.detalhes || '-'}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}