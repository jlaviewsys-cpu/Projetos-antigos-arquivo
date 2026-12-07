"use client";
// R16 — Cenário orçamentário (budget) e rolling forecast: cadastra centro de custo,
// define o orçamento anual (distribuído em 12 meses), registra a execução (realizado)
// mês a mês, e gera o relatório comparativo Orçado × Realizado × Previsto — os meses
// futuros são reprojetados pelo índice informado na hora (cláusula 5.5).
// R17 — Bloqueio/reserva orçamentária + workflow de aprovação: solicitar uma compra
// verifica o saldo (orçado − realizado − reservado) do centro de custo na hora; se
// exceder, nasce BLOQUEADA (nada reservado); senão nasce PENDENTE (reservada) até
// ser aprovada/rejeitada — cada solicitação é uma linha do "log do workflow".
import { useEffect, useState } from "react";
import { AlertCircle, Ban, Calculator, CheckCircle2, Clock, LandmarkIcon, ShoppingCart, TrendingUp, Wallet2 } from "lucide-react";
import type { CentroCusto, RelatorioOrcamentario, SolicitacaoCompra } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { BarCompare } from "@/components/bar-compare";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const ROTULO_STATUS: Record<SolicitacaoCompra["status"], { texto: string; className: string }> = {
  BLOQUEADA: { texto: "Bloqueada", className: "bg-destructive/15 text-destructive border-destructive/30" },
  PENDENTE: { texto: "Pendente de aprovação", className: "bg-chart-4/15 text-chart-4 border-chart-4/30" },
  APROVADA: { texto: "Aprovada", className: "bg-chart-2/15 text-chart-2 border-chart-2/30" },
  REJEITADA: { texto: "Rejeitada", className: "bg-muted text-muted-foreground border-border" },
};

export default function Orcamento() {
  const [centros, setCentros] = useState<CentroCusto[]>([]);
  const [relatorio, setRelatorio] = useState<RelatorioOrcamentario>();

  const [formCentro, setFormCentro] = useState({ codigo: "", nome: "" });
  const [enviandoCentro, setEnviandoCentro] = useState(false);
  const [erroCentro, setErroCentro] = useState<string>();

  const [formOrcamento, setFormOrcamento] = useState({ centroCustoCodigo: "", exercicio: "2026", valorOrcadoAnual: "" });
  const [enviandoOrcamento, setEnviandoOrcamento] = useState(false);
  const [erroOrcamento, setErroOrcamento] = useState<string>();

  const [formLancamento, setFormLancamento] = useState({ centroCustoCodigo: "", competencia: "", valor: "", descricao: "" });
  const [enviandoLancamento, setEnviandoLancamento] = useState(false);
  const [erroLancamento, setErroLancamento] = useState<string>();

  const [formRelatorio, setFormRelatorio] = useState({ centroCustoCodigo: "", exercicio: "2026", competenciaReferencia: "", indice: "1" });
  const [gerando, setGerando] = useState(false);
  const [erroRelatorio, setErroRelatorio] = useState<string>();

  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoCompra[]>([]);
  const [formSolicitacao, setFormSolicitacao] = useState({ centroCustoCodigo: "", exercicio: "2026", valor: "", descricao: "" });
  const [enviandoSolicitacao, setEnviandoSolicitacao] = useState(false);
  const [erroSolicitacao, setErroSolicitacao] = useState<string>();
  const [ultimaSolicitacao, setUltimaSolicitacao] = useState<SolicitacaoCompra>();
  const [decidindoId, setDecidindoId] = useState<string>();

  async function carregarCentros() {
    try {
      const r = await fetch("/api/orcamento/centros-custo");
      const j = await r.json();
      if (j.ok) setCentros(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  async function carregarSolicitacoes() {
    try {
      const r = await fetch("/api/orcamento/solicitacoes-compra");
      const j = await r.json();
      if (j.ok) setSolicitacoes(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarCentros(); carregarSolicitacoes(); }, []);

  async function solicitarCompra() {
    setErroSolicitacao(undefined);
    setEnviandoSolicitacao(true);
    try {
      const r = await fetch("/api/orcamento/solicitacoes-compra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          centroCustoCodigo: formSolicitacao.centroCustoCodigo,
          exercicio: Number(formSolicitacao.exercicio),
          valor: Number(String(formSolicitacao.valor).replace(",", ".")),
          descricao: formSolicitacao.descricao,
        }),
      });
      const j = await r.json();
      if (!j.ok) setErroSolicitacao(j.error?.mensagem);
      else {
        const nova: SolicitacaoCompra = j.data;
        setUltimaSolicitacao(nova);
        setFormSolicitacao({ ...formSolicitacao, valor: "", descricao: "" });
        await carregarSolicitacoes();
      }
    } catch {
      setErroSolicitacao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoSolicitacao(false); }
  }

  async function decidir(id: string, aprovar: boolean) {
    setDecidindoId(id);
    try {
      await fetch(`/api/orcamento/solicitacoes-compra/${id}/decisao`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aprovar }),
      });
      await carregarSolicitacoes();
    } catch { /* API fora do ar; a linha simplesmente não muda de status */ }
    finally { setDecidindoId(undefined); }
  }

  async function criarCentro() {
    setErroCentro(undefined);
    setEnviandoCentro(true);
    try {
      const r = await fetch("/api/orcamento/centros-custo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formCentro),
      });
      const j = await r.json();
      if (!j.ok) setErroCentro(j.error?.mensagem);
      else {
        setFormCentro({ codigo: "", nome: "" });
        await carregarCentros();
      }
    } catch {
      setErroCentro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoCentro(false); }
  }

  async function definirOrcamento() {
    setErroOrcamento(undefined);
    setEnviandoOrcamento(true);
    try {
      const r = await fetch("/api/orcamento/orcamento-anual", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          centroCustoCodigo: formOrcamento.centroCustoCodigo,
          exercicio: Number(formOrcamento.exercicio),
          valorOrcadoAnual: Number(String(formOrcamento.valorOrcadoAnual).replace(",", ".")),
        }),
      });
      const j = await r.json();
      if (!j.ok) setErroOrcamento(j.error?.mensagem);
      else setFormOrcamento({ ...formOrcamento, valorOrcadoAnual: "" });
    } catch {
      setErroOrcamento("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoOrcamento(false); }
  }

  async function registrarLancamento() {
    setErroLancamento(undefined);
    setEnviandoLancamento(true);
    try {
      const r = await fetch("/api/orcamento/lancamentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          centroCustoCodigo: formLancamento.centroCustoCodigo,
          competencia: formLancamento.competencia,
          valor: Number(String(formLancamento.valor).replace(",", ".")),
          descricao: formLancamento.descricao,
        }),
      });
      const j = await r.json();
      if (!j.ok) setErroLancamento(j.error?.mensagem);
      else setFormLancamento({ ...formLancamento, competencia: "", valor: "", descricao: "" });
    } catch {
      setErroLancamento("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoLancamento(false); }
  }

  async function gerarRelatorio() {
    setErroRelatorio(undefined);
    setGerando(true);
    try {
      const params = new URLSearchParams({
        centroCustoCodigo: formRelatorio.centroCustoCodigo,
        exercicio: formRelatorio.exercicio,
        competenciaReferencia: formRelatorio.competenciaReferencia,
        indice: formRelatorio.indice,
      });
      const r = await fetch(`/api/orcamento/relatorio?${params.toString()}`);
      const j = await r.json();
      if (!j.ok) setErroRelatorio(j.error?.mensagem);
      else setRelatorio(j.data);
    } catch {
      setErroRelatorio("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setGerando(false); }
  }

  const kpis = relatorio && [
    { label: "Total orçado", valor: brl(relatorio.totalOrcado), icon: Wallet2 },
    { label: "Total realizado", valor: brl(relatorio.totalRealizado), icon: LandmarkIcon },
    { label: "Total previsto", valor: brl(relatorio.totalPrevisto), icon: TrendingUp },
    { label: "Índice aplicado (meses futuros)", valor: relatorio.indice.toString(), icon: Calculator },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2">
          <LandmarkIcon className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo 10 · R16</p>
          <h1 className="text-2xl font-semibold tracking-tight">Cenário orçamentário e rolling forecast</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            O orçamento anual é distribuído em 12 meses. Meses já encerrados usam o{" "}
            <strong className="text-foreground">realizado</strong> como previsto; meses futuros são
            reprojetados pelo <strong className="text-foreground">índice</strong> informado na hora
            (rolling forecast) — mude o índice e gere de novo para ver a mesma base produzir previsões diferentes.
          </p>
        </div>
      </div>

      {/* KPIs + relatório */}
      {relatorio && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {kpis!.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <Card key={kpi.label}>
                  <CardHeader className="space-y-1 p-4">
                    <div className="flex items-center justify-between">
                      <CardDescription className="text-xs uppercase tracking-wide">{kpi.label}</CardDescription>
                      <Icon className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <CardTitle className="font-mono text-lg">{kpi.valor}</CardTitle>
                  </CardHeader>
                </Card>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Relatório mensal — {relatorio.centroCusto.nome} ({relatorio.centroCusto.codigo}) · {relatorio.exercicio}</CardTitle>
                <CardDescription>Referência: {relatorio.competenciaReferencia}. Cada linha explica a regra aplicada.</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Competência</TableHead>
                      <TableHead className="text-right">Orçado</TableHead>
                      <TableHead className="text-right">Realizado</TableHead>
                      <TableHead className="text-right">Previsto</TableHead>
                      <TableHead>Regra</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {relatorio.linhas.map((l) => (
                      <TableRow key={l.competencia}>
                        <TableCell className="font-mono text-xs">{l.competencia}</TableCell>
                        <TableCell className="text-right font-mono">{brl(l.orcado)}</TableCell>
                        <TableCell className="text-right font-mono">{l.realizado > 0 ? brl(l.realizado) : "—"}</TableCell>
                        <TableCell className="text-right font-mono font-medium">{brl(l.previsto)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{l.regra}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Orçado × Realizado × Previsto</CardTitle>
                <CardDescription>Totais do exercício.</CardDescription>
              </CardHeader>
              <CardContent>
                <BarCompare
                  items={[
                    { label: "Orçado", value: relatorio.totalOrcado, tone: 5 },
                    { label: "Realizado", value: relatorio.totalRealizado, tone: 2 },
                    { label: "Previsto", value: relatorio.totalPrevisto, tone: 1 },
                  ]}
                />
              </CardContent>
            </Card>
          </div>
        </>
      )}

      {/* R17 — Workflow de solicitações de compra */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardHeader className="space-y-1 p-4">
            <div className="flex items-center justify-between">
              <CardDescription className="text-xs uppercase tracking-wide">Bloqueadas</CardDescription>
              <Ban className="h-4 w-4 text-muted-foreground" />
            </div>
            <CardTitle className="font-mono text-2xl">{solicitacoes.filter((s) => s.status === "BLOQUEADA").length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="space-y-1 p-4">
            <div className="flex items-center justify-between">
              <CardDescription className="text-xs uppercase tracking-wide">Pendentes de aprovação</CardDescription>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </div>
            <CardTitle className="font-mono text-2xl">{solicitacoes.filter((s) => s.status === "PENDENTE").length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="space-y-1 p-4">
            <div className="flex items-center justify-between">
              <CardDescription className="text-xs uppercase tracking-wide">Aprovadas</CardDescription>
              <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
            </div>
            <CardTitle className="font-mono text-2xl">{solicitacoes.filter((s) => s.status === "APROVADA").length}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Workflow de solicitações de compra</CardTitle>
          <CardDescription>Cada linha é um passo do workflow — o log exigido como evidência (R17).</CardDescription>
        </CardHeader>
        <CardContent>
          {solicitacoes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma solicitação ainda — use <strong className="text-foreground">Solicitar compra</strong> mais abaixo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Centro de custo</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {solicitacoes.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{s.centroCusto.codigo} — {s.centroCusto.nome}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{s.descricao}</TableCell>
                    <TableCell className="text-right font-mono">{brl(s.valor)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={ROTULO_STATUS[s.status].className}>{ROTULO_STATUS[s.status].texto}</Badge>
                    </TableCell>
                    <TableCell>
                      {s.status === "PENDENTE" && (
                        <div className="flex gap-1.5">
                          <Button size="sm" variant="outline" disabled={decidindoId === s.id} onClick={() => decidir(s.id, true)}>
                            Aprovar
                          </Button>
                          <Button size="sm" variant="outline" disabled={decidindoId === s.id} onClick={() => decidir(s.id, false)}>
                            Rejeitar
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
              <ShoppingCart className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Solicitar compra</CardTitle>
              <CardDescription>
                Verifica o saldo disponível (orçado − realizado − reservado) na hora. Se exceder, a
                solicitação nasce <strong className="text-foreground">bloqueada</strong>; senão, fica{" "}
                <strong className="text-foreground">reservada</strong> aguardando aprovação.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Centro de custo</Label>
              <Select value={formSolicitacao.centroCustoCodigo} onValueChange={(v) => setFormSolicitacao({ ...formSolicitacao, centroCustoCodigo: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {centros.map((c) => <SelectItem key={c.id} value={c.codigo}>{c.codigo} — {c.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Exercício</Label>
              <Input placeholder="2026" value={formSolicitacao.exercicio} onChange={(e) => setFormSolicitacao({ ...formSolicitacao, exercicio: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Valor (R$)</Label>
              <Input placeholder="15000,00" value={formSolicitacao.valor} onChange={(e) => setFormSolicitacao({ ...formSolicitacao, valor: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Input placeholder="Reforma da sede" value={formSolicitacao.descricao} onChange={(e) => setFormSolicitacao({ ...formSolicitacao, descricao: e.target.value })} />
            </div>
          </div>
          <Button
            onClick={solicitarCompra}
            disabled={enviandoSolicitacao || !formSolicitacao.centroCustoCodigo || !formSolicitacao.valor || !formSolicitacao.descricao}
          >
            {enviandoSolicitacao ? "Verificando saldo..." : "Solicitar compra"}
          </Button>

          {erroSolicitacao && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao solicitar</AlertTitle>
              <AlertDescription>{erroSolicitacao}</AlertDescription>
            </Alert>
          )}

          {ultimaSolicitacao && (
            <Alert className={cn(ultimaSolicitacao.status === "BLOQUEADA" ? "border-destructive/30 bg-destructive/10" : "border-chart-2/30 bg-chart-2/10")}>
              {ultimaSolicitacao.status === "BLOQUEADA" ? <Ban className="text-destructive" /> : <CheckCircle2 className="text-chart-2" />}
              <AlertTitle className={ultimaSolicitacao.status === "BLOQUEADA" ? "text-destructive" : "text-chart-2"}>
                {ultimaSolicitacao.status === "BLOQUEADA" ? "Compra bloqueada — saldo insuficiente" : "Compra reservada — aguardando aprovação"}
              </AlertTitle>
              <AlertDescription className={ultimaSolicitacao.status === "BLOQUEADA" ? "text-destructive" : "text-chart-2"}>
                {ultimaSolicitacao.motivo}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Ações — gerar relatório */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Gerar relatório</CardTitle>
              <CardDescription>Escolha o centro de custo, o exercício e o índice do rolling forecast.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Centro de custo</Label>
              <Select value={formRelatorio.centroCustoCodigo} onValueChange={(v) => setFormRelatorio({ ...formRelatorio, centroCustoCodigo: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {centros.map((c) => <SelectItem key={c.id} value={c.codigo}>{c.codigo} — {c.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Exercício</Label>
              <Input placeholder="2026" value={formRelatorio.exercicio} onChange={(e) => setFormRelatorio({ ...formRelatorio, exercicio: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Competência de referência</Label>
              <Input placeholder="2026-07" value={formRelatorio.competenciaReferencia} onChange={(e) => setFormRelatorio({ ...formRelatorio, competenciaReferencia: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Índice (meses futuros)</Label>
              <Input placeholder="1.05" value={formRelatorio.indice} onChange={(e) => setFormRelatorio({ ...formRelatorio, indice: e.target.value })} />
            </div>
          </div>
          <Button onClick={gerarRelatorio} disabled={gerando || !formRelatorio.centroCustoCodigo || !formRelatorio.competenciaReferencia}>
            {gerando ? "Gerando..." : "Gerar relatório"}
          </Button>

          {erroRelatorio && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao gerar relatório</AlertTitle>
              <AlertDescription>{erroRelatorio}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Ações — cadastrar centro de custo */}
      <Card>
        <CardHeader>
          <CardTitle>Cadastrar centro de custo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Código</Label>
              <Input placeholder="CC-001" value={formCentro.codigo} onChange={(e) => setFormCentro({ ...formCentro, codigo: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Nome</Label>
              <Input placeholder="Secretaria de Administração" value={formCentro.nome} onChange={(e) => setFormCentro({ ...formCentro, nome: e.target.value })} />
            </div>
          </div>
          <Button onClick={criarCentro} disabled={enviandoCentro || !formCentro.codigo || !formCentro.nome}>
            {enviandoCentro ? "Gravando..." : "Cadastrar"}
          </Button>
          {erroCentro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao cadastrar</AlertTitle>
              <AlertDescription>{erroCentro}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Ações — definir orçamento anual */}
      <Card>
        <CardHeader>
          <CardTitle>Definir orçamento anual</CardTitle>
          <CardDescription>Distribuído igualmente nos 12 meses do exercício.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Centro de custo</Label>
              <Select value={formOrcamento.centroCustoCodigo} onValueChange={(v) => setFormOrcamento({ ...formOrcamento, centroCustoCodigo: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {centros.map((c) => <SelectItem key={c.id} value={c.codigo}>{c.codigo} — {c.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Exercício</Label>
              <Input placeholder="2026" value={formOrcamento.exercicio} onChange={(e) => setFormOrcamento({ ...formOrcamento, exercicio: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Valor orçado anual (R$)</Label>
              <Input placeholder="120000,00" value={formOrcamento.valorOrcadoAnual} onChange={(e) => setFormOrcamento({ ...formOrcamento, valorOrcadoAnual: e.target.value })} />
            </div>
          </div>
          <Button onClick={definirOrcamento} disabled={enviandoOrcamento || !formOrcamento.centroCustoCodigo || !formOrcamento.valorOrcadoAnual}>
            {enviandoOrcamento ? "Gravando..." : "Definir orçamento"}
          </Button>
          {erroOrcamento && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao gravar</AlertTitle>
              <AlertDescription>{erroOrcamento}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Ações — registrar lançamento realizado */}
      <Card>
        <CardHeader>
          <CardTitle>Registrar execução (realizado)</CardTitle>
          <CardDescription>Gasto real do centro de custo num mês.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Centro de custo</Label>
              <Select value={formLancamento.centroCustoCodigo} onValueChange={(v) => setFormLancamento({ ...formLancamento, centroCustoCodigo: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {centros.map((c) => <SelectItem key={c.id} value={c.codigo}>{c.codigo} — {c.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Competência</Label>
              <Input placeholder="2026-07" value={formLancamento.competencia} onChange={(e) => setFormLancamento({ ...formLancamento, competencia: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Valor (R$)</Label>
              <Input placeholder="9500,00" value={formLancamento.valor} onChange={(e) => setFormLancamento({ ...formLancamento, valor: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Input placeholder="Folha de pagamento julho" value={formLancamento.descricao} onChange={(e) => setFormLancamento({ ...formLancamento, descricao: e.target.value })} />
            </div>
          </div>
          <Button
            onClick={registrarLancamento}
            disabled={enviandoLancamento || !formLancamento.centroCustoCodigo || !formLancamento.competencia || !formLancamento.valor || !formLancamento.descricao}
          >
            {enviandoLancamento ? "Gravando..." : "Registrar"}
          </Button>
          {erroLancamento && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao gravar</AlertTitle>
              <AlertDescription>{erroLancamento}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
