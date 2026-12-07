"use client";
// R49 — Dashboards preditivos (escopo ampliado, R43+, último módulo do backlog): R25/R38 são
// descritivos ou de tempo real; aqui é capacidade preditiva de verdade — regressão linear sobre
// uma série histórica arbitrária (calcularRegressaoLinear/projetarValores em motor.ts),
// projetando N períodos futuros e classificando a tendência. Nada hardcoded: a mesma série com
// horizonte diferente produz projeções diferentes.
import { useEffect, useState } from "react";
import { AlertCircle, ListTree, Minus, Plus, TrendingDown, TrendingUp, Trash2 } from "lucide-react";
import type { ProjecaoPreditiva, Tendencia } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LineChartPreditivo } from "@/components/line-chart-preditivo";

const ROTULO_TENDENCIA: Record<Tendencia, { texto: string; className: string; icon: typeof TrendingUp }> = {
  CRESCENTE: { texto: "Crescente", className: "bg-chart-2/15 text-chart-2 border-chart-2/30", icon: TrendingUp },
  DECRESCENTE: { texto: "Decrescente", className: "bg-destructive/15 text-destructive border-destructive/30", icon: TrendingDown },
  ESTAVEL: { texto: "Estável", className: "bg-muted text-muted-foreground border-border", icon: Minus },
};

export default function PreditivoPage() {
  const [series, setSeries] = useState<ProjecaoPreditiva[]>([]);
  const [seriesEmGrafico, setSeriesEmGrafico] = useState<Set<string>>(new Set());
  const [nome, setNome] = useState("");
  const [periodosFuturos, setPeriodosFuturos] = useState("3");
  const [pontos, setPontos] = useState<{ periodo: string; valor: string }[]>([
    { periodo: "", valor: "" },
    { periodo: "", valor: "" },
  ]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();

  async function carregarSeries() {
    try {
      const r = await fetch("/api/preditivo/series");
      const j = await r.json();
      if (j.ok) setSeries(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarSeries(); }, []);

  function atualizarPonto(idx: number, campo: "periodo" | "valor", valor: string) {
    setPontos((atual) => atual.map((p, i) => (i === idx ? { ...p, [campo]: valor } : p)));
  }
  function adicionarPonto() {
    setPontos((atual) => [...atual, { periodo: "", valor: "" }]);
  }
  function removerPonto(idx: number) {
    setPontos((atual) => (atual.length <= 2 ? atual : atual.filter((_, i) => i !== idx)));
  }

  async function criarSerie() {
    setErro(undefined);
    setEnviando(true);
    try {
      const pontosValidos = pontos.filter((p) => p.periodo && p.valor).map((p) => ({ periodo: p.periodo, valor: Number(p.valor.replace(",", ".")) }));
      const r = await fetch("/api/preditivo/series", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, pontos: pontosValidos, periodosFuturos: Number(periodosFuturos) }),
      });
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else {
        setNome("");
        setPontos([{ periodo: "", valor: "" }, { periodo: "", valor: "" }]);
        await carregarSeries();
      }
    } catch {
      setErro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviando(false); }
  }

  const crescentes = series.filter((s) => s.tendencia === "CRESCENTE").length;
  const decrescentes = series.filter((s) => s.tendencia === "DECRESCENTE").length;

  const kpis = [
    { label: "Séries cadastradas", valor: String(series.length) },
    { label: "Em tendência crescente", valor: String(crescentes) },
    { label: "Em tendência decrescente", valor: String(decrescentes) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
          <TrendingUp className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Escopo ampliado · R49</p>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboards preditivos</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Informe uma série histórica (período + valor) e o número de períodos futuros — a
            projeção é calculada por regressão linear sobre os pontos reais, nunca fixa.
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-3">
        {kpis.map((kpi) => (
          <Card key={kpi.label}>
            <CardHeader className="space-y-1 p-4">
              <CardDescription className="text-xs uppercase tracking-wide">{kpi.label}</CardDescription>
              <CardTitle className="font-mono text-2xl">{kpi.valor}</CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      {/* Séries e projeções */}
      {series.length === 0 ? (
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">
              Nenhuma série ainda — use <strong className="text-foreground">Nova série preditiva</strong> mais abaixo.
            </p>
          </CardContent>
        </Card>
      ) : (
        series.map((s) => {
          const Icon = ROTULO_TENDENCIA[s.tendencia].icon;
          const emGrafico = seriesEmGrafico.has(s.id);
          return (
            <Card key={s.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>{s.nome}</CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={ROTULO_TENDENCIA[s.tendencia].className}>
                      <Icon className="h-3.5 w-3.5" /> {ROTULO_TENDENCIA[s.tendencia].texto}
                    </Badge>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setSeriesEmGrafico((atual) => {
                          const novo = new Set(atual);
                          if (novo.has(s.id)) novo.delete(s.id);
                          else novo.add(s.id);
                          return novo;
                        })
                      }
                    >
                      <ListTree className="h-4 w-4" /> {emGrafico ? "Ver tabela" : "Ver gráfico"}
                    </Button>
                  </div>
                </div>
                <CardDescription>Inclinação: <span className="font-mono">{s.inclinacao}</span> por período.</CardDescription>
              </CardHeader>
              <CardContent>
                {emGrafico ? (
                  <LineChartPreditivo historico={s.pontosHistoricos} projetado={s.pontosProjetados} />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Período</TableHead>
                        <TableHead className="text-right">Valor</TableHead>
                        <TableHead>Origem</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {s.pontosHistoricos.map((p) => (
                        <TableRow key={p.periodo}>
                          <TableCell className="font-mono text-xs">{p.periodo}</TableCell>
                          <TableCell className="text-right font-mono">{p.valor}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">Histórico</TableCell>
                        </TableRow>
                      ))}
                      {s.pontosProjetados.map((p) => (
                        <TableRow key={p.periodo}>
                          <TableCell className="font-mono text-xs text-chart-1">{p.periodo}</TableCell>
                          <TableCell className="text-right font-mono text-chart-1 font-medium">{p.valor}</TableCell>
                          <TableCell className="text-xs text-chart-1">Projetado</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          );
        })
      )}

      {/* Nova série preditiva */}
      <Card>
        <CardHeader>
          <CardTitle>Nova série preditiva</CardTitle>
          <CardDescription>Períodos no formato AAAA-MM, em ordem cronológica.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Nome da série</Label>
              <Input placeholder="Ex.: Arrecadação de contribuições" value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Períodos futuros a projetar</Label>
              <Input placeholder="3" value={periodosFuturos} onChange={(e) => setPeriodosFuturos(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Pontos históricos</Label>
            <div className="space-y-2">
              {pontos.map((p, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-[160px_1fr_auto] items-center">
                  <Input placeholder="AAAA-MM" value={p.periodo} onChange={(e) => atualizarPonto(idx, "periodo", e.target.value)} />
                  <Input placeholder="Valor" value={p.valor} onChange={(e) => atualizarPonto(idx, "valor", e.target.value)} />
                  <Button type="button" size="icon" variant="ghost" disabled={pontos.length <= 2} onClick={() => removerPonto(idx)} aria-label="Remover ponto">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            <Button type="button" size="sm" variant="outline" onClick={adicionarPonto}>
              <Plus className="h-4 w-4" /> Adicionar ponto
            </Button>
          </div>

          <Button
            onClick={criarSerie}
            disabled={enviando || !nome || !periodosFuturos || pontos.filter((p) => p.periodo && p.valor).length < 2}
          >
            {enviando ? "Calculando..." : "Calcular projeção"}
          </Button>
          {erro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao calcular</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
