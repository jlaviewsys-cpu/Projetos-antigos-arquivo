"use client";
// R19 — Viabilidade econômica de investimento: informa as premissas (investimento inicial,
// fluxos de caixa projetados por período, taxa mínima de atratividade) e o motor calcula
// VPL, TIR e Payback simples/descontado — evidência exigida pelo requisito. Layout de
// dashboard: KPIs no topo, análises realizadas (tabela clicável) + detalhe, ação abaixo.
import { useEffect, useState } from "react";
import { AlertCircle, Calculator, CheckCircle2, TrendingDown, TrendingUp, XCircle } from "lucide-react";
import type { AnaliseViabilidade } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { BarCompare } from "@/components/bar-compare";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const pct = (v: number) => `${(v * 100).toFixed(2)}%`;

export default function Viabilidade() {
  const [analises, setAnalises] = useState<AnaliseViabilidade[]>([]);
  const [selecionada, setSelecionada] = useState<AnaliseViabilidade>();

  const [form, setForm] = useState({ nome: "", investimentoInicial: "", fluxosCaixa: "", taxaMinimaAtratividade: "" });
  const [calculando, setCalculando] = useState(false);
  const [erro, setErro] = useState<string>();

  async function carregarTudo() {
    try {
      const r = await fetch("/api/viabilidade/analises");
      const j = await r.json();
      if (j.ok) setAnalises(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  async function analisar() {
    setErro(undefined);
    setCalculando(true);
    try {
      const fluxosCaixa = form.fluxosCaixa
        .split(",")
        .map((v) => Number(v.trim().replace(",", ".")))
        .filter((v) => !Number.isNaN(v));
      const r = await fetch("/api/viabilidade/analises", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: form.nome,
          investimentoInicial: Number(String(form.investimentoInicial).replace(",", ".")),
          fluxosCaixa,
          taxaMinimaAtratividade: Number(String(form.taxaMinimaAtratividade).replace(",", ".")) / 100,
        }),
      });
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else {
        const nova: AnaliseViabilidade = j.data;
        setSelecionada(nova);
        setForm({ nome: "", investimentoInicial: "", fluxosCaixa: "", taxaMinimaAtratividade: "" });
        await carregarTudo();
      }
    } catch {
      setErro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setCalculando(false); }
  }

  const totalAnalises = analises.length;
  const viaveis = analises.filter((a) => a.viavel).length;
  const naoViaveis = totalAnalises - viaveis;

  const kpis = [
    { label: "Análises realizadas", valor: String(totalAnalises), icon: Calculator },
    { label: "Viáveis", valor: String(viaveis), icon: CheckCircle2 },
    { label: "Não viáveis", valor: String(naoViaveis), icon: XCircle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2">
          <TrendingUp className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo 11 · R19</p>
          <h1 className="text-2xl font-semibold tracking-tight">Viabilidade econômica de investimento</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Informe o investimento inicial, os fluxos de caixa projetados por período e a taxa
            mínima de atratividade — o motor calcula <strong className="text-foreground">VPL</strong>,{" "}
            <strong className="text-foreground">TIR</strong> e <strong className="text-foreground">Payback</strong> (simples
            e descontado) e explica o veredito.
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
              </CardHeader>
            </Card>
          );
        })}
      </div>

      {/* Análises realizadas */}
      <Card>
        <CardHeader>
          <CardTitle>Análises realizadas</CardTitle>
          <CardDescription>Clique numa linha para ver o detalhe abaixo.</CardDescription>
        </CardHeader>
        <CardContent>
          {analises.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma análise ainda — use <strong className="text-foreground">Analisar investimento</strong> mais abaixo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead className="text-right">Investimento</TableHead>
                  <TableHead className="text-right">VPL</TableHead>
                  <TableHead className="text-right">TIR</TableHead>
                  <TableHead>Viabilidade</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {analises.map((a) => {
                  const ativa = selecionada?.id === a.id;
                  return (
                    <TableRow key={a.id} onClick={() => setSelecionada(a)} className={cn("cursor-pointer", ativa && "bg-accent/50")}>
                      <TableCell>{a.nome}</TableCell>
                      <TableCell className="text-right font-mono">{brl(a.investimentoInicial)}</TableCell>
                      <TableCell className={cn("text-right font-mono", a.vpl > 0 ? "text-chart-2" : "text-destructive")}>{brl(a.vpl)}</TableCell>
                      <TableCell className="text-right font-mono">{a.tir === null ? "—" : pct(a.tir)}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={cn("font-normal", a.viavel ? "text-chart-2" : "text-destructive")}>
                          {a.viavel ? "Viável" : "Não viável"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Detalhe da análise selecionada */}
      {selecionada && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle>{selecionada.nome}</CardTitle>
                  <CardDescription>TMA: {pct(selecionada.taxaMinimaAtratividade)} · {selecionada.fluxosCaixa.length} período(s) de fluxo de caixa</CardDescription>
                </div>
                <Badge variant="secondary" className={cn("font-normal", selecionada.viavel ? "text-chart-2" : "text-destructive")}>
                  {selecionada.viavel ? "Viável" : "Não viável"}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{selecionada.explicacao}</p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Período</TableHead>
                    <TableHead className="text-right">Fluxo de caixa</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow>
                    <TableCell className="font-mono text-xs">0</TableCell>
                    <TableCell className="text-right font-mono text-destructive">{brl(-selecionada.investimentoInicial)}</TableCell>
                  </TableRow>
                  {selecionada.fluxosCaixa.map((f, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-mono text-xs">{i + 1}</TableCell>
                      <TableCell className={cn("text-right font-mono", f >= 0 ? "text-chart-2" : "text-destructive")}>{brl(f)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Indicadores</CardTitle>
              <CardDescription>VPL, TIR e Payback.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">VPL</p>
                <p className={cn("font-mono text-xl font-semibold", selecionada.vpl > 0 ? "text-chart-2" : "text-destructive")}>{brl(selecionada.vpl)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">TIR</p>
                <p className="font-mono text-xl font-semibold">{selecionada.tir === null ? "não encontrada" : pct(selecionada.tir)}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Payback simples</p>
                <p className="font-mono text-xl font-semibold">{selecionada.paybackSimples === null ? "não paga" : `${selecionada.paybackSimples} período(s)`}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Payback descontado</p>
                <p className="font-mono text-xl font-semibold">{selecionada.paybackDescontado === null ? "não paga" : `${selecionada.paybackDescontado} período(s)`}</p>
              </div>
              <div className="pt-2">
                <BarCompare
                  items={[
                    { label: "Investimento inicial", value: selecionada.investimentoInicial, tone: 4 },
                    { label: "Soma dos fluxos", value: selecionada.fluxosCaixa.reduce((s, f) => s + Math.max(0, f), 0), tone: 2 },
                  ]}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Ações — analisar investimento */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <TrendingDown className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Analisar investimento</CardTitle>
              <CardDescription>Informe os fluxos de caixa separados por vírgula, um valor por período (ex.: 500, 600, 700).</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Nome do investimento</Label>
              <Input placeholder="Reforma da frota" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Investimento inicial (R$)</Label>
              <Input placeholder="100000,00" value={form.investimentoInicial} onChange={(e) => setForm({ ...form, investimentoInicial: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <Label>Taxa mínima de atratividade (% ao período)</Label>
              <Input placeholder="10" value={form.taxaMinimaAtratividade} onChange={(e) => setForm({ ...form, taxaMinimaAtratividade: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <Label>Fluxos de caixa por período</Label>
              <Input placeholder="30000, 35000, 40000, 45000" value={form.fluxosCaixa} onChange={(e) => setForm({ ...form, fluxosCaixa: e.target.value })} />
            </div>
          </div>
          <Button onClick={analisar} disabled={calculando || !form.nome || !form.investimentoInicial || !form.fluxosCaixa || !form.taxaMinimaAtratividade}>
            {calculando ? "Calculando..." : "Analisar investimento"}
          </Button>

          {erro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Não foi possível analisar</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
