"use client";
// R02 — Certidão de tempo de serviço, integrada ao módulo de frequência (ausência, R11):
// dias de ausência INJUSTIFICADA no período não contam para o tempo de serviço. Layout de
// dashboard (mesmo padrão dos demais módulos): KPIs no topo, "Certidões emitidas" (tabela
// clicável) + detalhe da certidão selecionada, ação de emitir nova abaixo.
import { useEffect, useState } from "react";
import { AlertCircle, CalendarClock, FileWarning, ScrollText } from "lucide-react";
import type { CertidaoTempoServico } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const dataBr = (v: string) => new Date(v + "T00:00:00").toLocaleDateString("pt-BR");

export default function CertidaoTempoServico() {
  const [certidoes, setCertidoes] = useState<CertidaoTempoServico[]>([]);
  const [selecionada, setSelecionada] = useState<CertidaoTempoServico>();

  const [form, setForm] = useState({ matricula: "", dataAdmissao: "", dataReferencia: "" });
  const [emitindo, setEmitindo] = useState(false);
  const [erro, setErro] = useState<string>();

  async function carregarTudo() {
    try {
      const r = await fetch("/api/folha/certidoes-tempo-servico");
      const j = await r.json();
      if (j.ok) setCertidoes(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar emitir */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  async function emitir() {
    setErro(undefined);
    setEmitindo(true);
    try {
      const r = await fetch(`/api/folha/empregados/${encodeURIComponent(form.matricula)}/certidao-tempo-servico`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataAdmissao: form.dataAdmissao, dataReferencia: form.dataReferencia }),
      });
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else {
        const nova: CertidaoTempoServico = j.data;
        setSelecionada(nova);
        setForm({ ...form, dataReferencia: "" });
        await carregarTudo();
      }
    } catch {
      setErro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEmitindo(false); }
  }

  const totalEmitidas = certidoes.length;
  const totalDiasDescontados = certidoes.reduce((s, c) => s + c.diasDescontados, 0);
  const empregadosUnicos = new Set(certidoes.map((c) => c.empregado.matricula)).size;

  const kpis = [
    { label: "Certidões emitidas", valor: String(totalEmitidas), nota: `${empregadosUnicos} empregado${empregadosUnicos === 1 ? "" : "s"}`, icon: ScrollText },
    { label: "Dias descontados (total)", valor: String(totalDiasDescontados), nota: "ausências INJUSTIFICADA no período", icon: FileWarning },
    { label: "Última emissão", valor: certidoes[0] ? dataBr(certidoes[0].criadoEm.slice(0, 10)) : "—", nota: certidoes[0]?.empregado.nome ?? "nenhuma ainda", icon: CalendarClock },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
          <ScrollText className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo 01 · R02</p>
          <h1 className="text-2xl font-semibold tracking-tight">Certidão de tempo de serviço</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Contagem de tempo de serviço integrada ao módulo de frequência (ausências, R11): dias de
            ausência <strong className="text-foreground">injustificada</strong> no período não contam
            para o tempo — o cálculo lê os dados já registrados em Ausências, ao vivo.
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-3">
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
                <p className="text-xs text-muted-foreground">{kpi.nota}</p>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      {/* Certidões emitidas */}
      <Card>
        <CardHeader>
          <CardTitle>Certidões emitidas</CardTitle>
          <CardDescription>Clique numa linha para ver o detalhe abaixo.</CardDescription>
        </CardHeader>
        <CardContent>
          {certidoes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma certidão emitida ainda — use <strong className="text-foreground">Emitir certidão</strong> mais abaixo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Empregado</TableHead>
                  <TableHead>Admissão</TableHead>
                  <TableHead>Referência</TableHead>
                  <TableHead className="text-right">Tempo líquido</TableHead>
                  <TableHead className="text-right">Descontado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {certidoes.map((c) => {
                  const ativa = selecionada?.id === c.id;
                  return (
                    <TableRow key={c.id} onClick={() => setSelecionada(c)} className={cn("cursor-pointer", ativa && "bg-accent/50")}>
                      <TableCell>{c.empregado.nome} ({c.empregado.matricula})</TableCell>
                      <TableCell className="font-mono text-xs">{dataBr(c.dataAdmissao)}</TableCell>
                      <TableCell className="font-mono text-xs">{dataBr(c.dataReferencia)}</TableCell>
                      <TableCell className="text-right font-medium">{c.tempoFormatado}</TableCell>
                      <TableCell className="text-right font-mono">{c.diasDescontados > 0 ? `${c.diasDescontados} dia(s)` : "—"}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Detalhe da certidão selecionada */}
      {selecionada && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>Certidão — {selecionada.empregado.nome}</CardTitle>
                <CardDescription>
                  Matrícula {selecionada.empregado.matricula} · admissão {dataBr(selecionada.dataAdmissao)} · referência {dataBr(selecionada.dataReferencia)}
                </CardDescription>
              </div>
              <Badge variant="secondary" className="px-3 py-1.5 text-sm font-normal">
                Tempo líquido: <strong className="ml-1">{selecionada.tempoFormatado}</strong>
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary" className="px-3 py-1.5 text-xs font-normal">
                <span className="text-muted-foreground">Dias corridos:</span>&nbsp;<strong className="font-mono">{selecionada.diasCorridos}</strong>
              </Badge>
              <Badge variant="secondary" className="px-3 py-1.5 text-xs font-normal">
                <span className="text-muted-foreground">Dias descontados:</span>&nbsp;<strong className="font-mono">{selecionada.diasDescontados}</strong>
              </Badge>
              <Badge variant="secondary" className="px-3 py-1.5 text-xs font-normal">
                <span className="text-muted-foreground">Dias líquidos:</span>&nbsp;<strong className="font-mono">{selecionada.diasLiquidos}</strong>
              </Badge>
            </div>

            {selecionada.ausenciasConsideradas.length > 0 ? (
              <div>
                <h3 className="mb-2 text-sm font-medium">Ausências injustificadas descontadas (integração com R11)</h3>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Data</TableHead>
                      <TableHead className="text-right">Dias</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selecionada.ausenciasConsideradas.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="font-mono text-xs">{dataBr(a.data)}</TableCell>
                        <TableCell className="text-right">{a.dias}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Nenhuma ausência injustificada no período — tempo corrido integral considerado.</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Ações — emitir certidão */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <ScrollText className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Emitir certidão</CardTitle>
              <CardDescription>Empregado precisa já existir (calcule ao menos um holerite em /folha antes).</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Matrícula</Label>
              <Input value={form.matricula} onChange={(e) => setForm({ ...form, matricula: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data de admissão</Label>
              <Input placeholder="2020-03-01" value={form.dataAdmissao} onChange={(e) => setForm({ ...form, dataAdmissao: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data de referência</Label>
              <Input placeholder="2026-07-22" value={form.dataReferencia} onChange={(e) => setForm({ ...form, dataReferencia: e.target.value })} />
            </div>
          </div>
          <Button onClick={emitir} disabled={emitindo || !form.matricula || !form.dataAdmissao || !form.dataReferencia}>
            {emitindo ? "Emitindo..." : "Emitir certidão"}
          </Button>

          {erro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Certidão NÃO emitida</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
