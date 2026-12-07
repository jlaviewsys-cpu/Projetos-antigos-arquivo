"use client";
// R36 — Log de acessos e relatório de tempo de resposta. As durações vêm da medição real de
// cada requisição no middleware da API (process.hrtime) — nada hardcoded (cláusula 5.5).
import { useEffect, useState } from "react";
import { Activity, AlertTriangle, Clock, Gauge, RefreshCw } from "lucide-react";
import type { EstatisticasResposta, RegistroAcesso } from "@gestao/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const horaBr = (v: string) => new Date(v).toLocaleTimeString("pt-BR");

function corStatus(status: number) {
  if (status >= 500) return "bg-destructive/15 text-destructive border-destructive/30";
  if (status >= 400) return "bg-chart-4/15 text-chart-4 border-chart-4/30";
  return "bg-chart-2/15 text-chart-2 border-chart-2/30";
}

export default function PerformancePage() {
  const [resumo, setResumo] = useState<EstatisticasResposta>();
  const [acessos, setAcessos] = useState<RegistroAcesso[]>([]);
  const [atualizando, setAtualizando] = useState(false);

  async function carregar() {
    setAtualizando(true);
    try {
      const [rResumo, rAcessos] = await Promise.all([
        fetch("/api/performance/resumo").then((r) => r.json()),
        fetch("/api/performance/acessos?limite=50").then((r) => r.json()),
      ]);
      if (rResumo.ok) setResumo(rResumo.data);
      if (rAcessos.ok) setAcessos(rAcessos.data);
    } catch { /* API fora do ar */ } finally { setAtualizando(false); }
  }

  useEffect(() => { carregar(); }, []);

  const kpis = resumo && [
    { label: "Requisições registradas", valor: String(resumo.totalRequisicoes), icon: Activity },
    { label: "Tempo médio de resposta", valor: `${resumo.mediaMs} ms`, icon: Clock },
    { label: "P95 de tempo de resposta", valor: `${resumo.p95Ms} ms`, icon: Gauge },
    { label: "Taxa de erro", valor: `${resumo.taxaErroPct}%`, icon: AlertTriangle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
            <Gauge className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo · R36</p>
            <h1 className="text-2xl font-semibold tracking-tight">Log de acessos e desempenho</h1>
            <p className="text-muted-foreground text-sm max-w-2xl">
              Tempo de resposta medido em cada requisição real à API — suporta operações
              simultâneas de múltiplos perfis, cada uma registrada individualmente.
            </p>
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={carregar} disabled={atualizando}>
          <RefreshCw className={atualizando ? "h-4 w-4 animate-spin" : "h-4 w-4"} /> Atualizar
        </Button>
      </div>

      {kpis && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Card key={kpi.label}>
                <CardHeader className="space-y-1 p-4">
                  <div className="flex items-center justify-between">
                    <CardDescription className="text-xs uppercase tracking-wide">{kpi.label}</CardDescription>
                    <Icon className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <CardTitle className="font-mono text-2xl">{kpi.valor}</CardTitle>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Últimos acessos</CardTitle>
          <CardDescription>Requisições mais recentes à API, com método, rota, status, perfil e tempo de resposta.</CardDescription>
        </CardHeader>
        <CardContent>
          {acessos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum acesso registrado ainda — navegue pelo sistema e clique em Atualizar.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Horário</TableHead>
                  <TableHead>Método</TableHead>
                  <TableHead>Rota</TableHead>
                  <TableHead>Perfil</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Duração</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {acessos.map((a, i) => (
                  <TableRow key={i}>
                    <TableCell className="text-xs text-muted-foreground">{horaBr(a.ocorridoEm)}</TableCell>
                    <TableCell className="font-mono text-xs">{a.metodo}</TableCell>
                    <TableCell className="font-mono text-xs">{a.caminho}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{a.papelAcesso ?? "—"}</TableCell>
                    <TableCell><Badge variant="outline" className={corStatus(a.status)}>{a.status}</Badge></TableCell>
                    <TableCell className="text-right font-mono text-xs">{a.duracaoMs.toFixed(1)} ms</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
