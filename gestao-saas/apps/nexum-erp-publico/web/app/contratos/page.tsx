"use client";
// R23 — Contrato com reajuste por índice (ex.: IPC-FIPE) e alerta de vencimento: cadastra o
// contrato, aplica reajustes (histórico), e consulta os marcos contratuais + o alerta de
// vencimento contra uma data de referência e um limiar de dias — ambos informados na hora
// (cláusula 5.5). O "Alertas de vencimento" é a notificação exigida como evidência.
import { useEffect, useState } from "react";
import { AlertCircle, AlertTriangle, Calculator, CheckCircle2, FileClock, ScrollText, TrendingUp } from "lucide-react";
import type { Contrato, ContratoDetalhado } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (v: string) => new Date(v + "T00:00:00").toLocaleDateString("pt-BR");

const ROTULO_MARCO: Record<string, string> = {
  ASSINATURA: "Assinatura",
  REAJUSTE: "Reajuste",
  ALERTA_VENCIMENTO: "Alerta de vencimento",
  VENCIMENTO: "Vencimento",
};

export default function Contratos() {
  const [contratos, setContratos] = useState<Contrato[]>([]);
  const [alertas, setAlertas] = useState<ContratoDetalhado[]>([]);
  const [detalhe, setDetalhe] = useState<ContratoDetalhado>();

  const [formContrato, setFormContrato] = useState({
    numero: "", fornecedor: "", objeto: "", valorOriginal: "", dataInicio: "", dataVencimento: "", indiceReajuste: "IPC-FIPE",
  });
  const [enviandoContrato, setEnviandoContrato] = useState(false);
  const [erroContrato, setErroContrato] = useState<string>();

  const [formReajuste, setFormReajuste] = useState({ numero: "", percentualIndice: "", dataAplicacao: "" });
  const [enviandoReajuste, setEnviandoReajuste] = useState(false);
  const [erroReajuste, setErroReajuste] = useState<string>();

  const [formConsulta, setFormConsulta] = useState({ numero: "", dataReferencia: "", limiarDias: "90" });
  const [consultando, setConsultando] = useState(false);
  const [erroConsulta, setErroConsulta] = useState<string>();

  const [dataReferenciaAlertas, setDataReferenciaAlertas] = useState("");
  const [limiarAlertas, setLimiarAlertas] = useState("90");

  async function carregarContratos() {
    try {
      const r = await fetch("/api/contratos");
      const j = await r.json();
      if (j.ok) setContratos(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  async function carregarAlertas(dataReferencia: string, limiarDias: string) {
    if (!dataReferencia) return;
    try {
      const params = new URLSearchParams({ dataReferencia, limiarDias });
      const r = await fetch(`/api/contratos/alertas/vencimento?${params.toString()}`);
      const j = await r.json();
      if (j.ok) setAlertas(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => {
    carregarContratos();
    const hoje = new Date().toISOString().slice(0, 10);
    setDataReferenciaAlertas(hoje);
    carregarAlertas(hoje, "90");
  }, []);

  async function cadastrarContrato() {
    setErroContrato(undefined);
    setEnviandoContrato(true);
    try {
      const r = await fetch("/api/contratos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formContrato,
          valorOriginal: Number(String(formContrato.valorOriginal).replace(",", ".")),
        }),
      });
      const j = await r.json();
      if (!j.ok) setErroContrato(j.error?.mensagem);
      else {
        setFormContrato({ numero: "", fornecedor: "", objeto: "", valorOriginal: "", dataInicio: "", dataVencimento: "", indiceReajuste: "IPC-FIPE" });
        await carregarContratos();
      }
    } catch {
      setErroContrato("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoContrato(false); }
  }

  async function aplicarReajuste() {
    setErroReajuste(undefined);
    setEnviandoReajuste(true);
    try {
      const r = await fetch(`/api/contratos/${encodeURIComponent(formReajuste.numero)}/reajustes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          percentualIndice: Number(String(formReajuste.percentualIndice).replace(",", ".")) / 100,
          dataAplicacao: formReajuste.dataAplicacao,
        }),
      });
      const j = await r.json();
      if (!j.ok) setErroReajuste(j.error?.mensagem);
      else {
        setFormReajuste({ ...formReajuste, percentualIndice: "", dataAplicacao: "" });
        await carregarContratos();
        if (detalhe?.numero === formReajuste.numero) await consultarDetalhe(formReajuste.numero, formConsulta.dataReferencia, formConsulta.limiarDias);
      }
    } catch {
      setErroReajuste("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoReajuste(false); }
  }

  async function consultarDetalhe(numero: string, dataReferencia: string, limiarDias: string) {
    setErroConsulta(undefined);
    setConsultando(true);
    try {
      const params = new URLSearchParams({ dataReferencia, limiarDias });
      const r = await fetch(`/api/contratos/${encodeURIComponent(numero)}?${params.toString()}`);
      const j = await r.json();
      if (!j.ok) setErroConsulta(j.error?.mensagem);
      else setDetalhe(j.data);
    } catch {
      setErroConsulta("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setConsultando(false); }
  }

  const totalContratos = contratos.length;
  const valorTotalAtual = contratos.reduce((s, c) => s + c.valorAtual, 0);

  const kpis = [
    { label: "Contratos cadastrados", valor: String(totalContratos), icon: ScrollText },
    { label: "Em alerta de vencimento", valor: String(alertas.length), icon: AlertTriangle },
    { label: "Valor total atual", valor: brl(valorTotalAtual), icon: TrendingUp },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-4/15 text-chart-4">
          <FileClock className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo 12 · R23</p>
          <h1 className="text-2xl font-semibold tracking-tight">Contratos — reajuste e vencimento</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Aplique reajustes (ex.: <strong className="text-foreground">IPC-FIPE</strong>) e acompanhe os{" "}
            <strong className="text-foreground">marcos contratuais</strong>. O alerta de vencimento é
            recalculado contra a data de referência e o limiar de dias informados na hora.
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
                <CardTitle className="font-mono text-lg">{kpi.valor}</CardTitle>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      {/* Alertas de vencimento — a notificação exigida como evidência */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Alertas de vencimento</CardTitle>
              <CardDescription>Contratos vencidos ou a vencer dentro do limiar — recalculado na hora.</CardDescription>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Data de referência</Label>
                <Input className="w-[150px]" value={dataReferenciaAlertas} onChange={(e) => setDataReferenciaAlertas(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Limiar (dias)</Label>
                <Input className="w-[90px]" value={limiarAlertas} onChange={(e) => setLimiarAlertas(e.target.value)} />
              </div>
              <Button size="sm" variant="outline" onClick={() => carregarAlertas(dataReferenciaAlertas, limiarAlertas)}>
                Recalcular
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {alertas.length === 0 ? (
            <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-chart-2" />
              Nenhum contrato em alerta no momento.
            </div>
          ) : (
            <div className="space-y-3">
              {alertas.map((a) => (
                <Alert key={a.id} className="border-chart-4/30 bg-chart-4/10">
                  <AlertTriangle className="text-chart-4" />
                  <AlertTitle className="text-chart-4">{a.numero} — {a.fornecedor}</AlertTitle>
                  <AlertDescription className="text-chart-4">{a.mensagemAlerta}</AlertDescription>
                </Alert>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Contratos cadastrados */}
      <Card>
        <CardHeader>
          <CardTitle>Contratos cadastrados</CardTitle>
          <CardDescription>Use "Consultar marcos" abaixo para ver a linha do tempo de um contrato.</CardDescription>
        </CardHeader>
        <CardContent>
          {contratos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum contrato cadastrado ainda.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Número</TableHead>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead>Vencimento</TableHead>
                  <TableHead className="text-right">Valor original</TableHead>
                  <TableHead className="text-right">Valor atual</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {contratos.map((c) => (
                  <TableRow
                    key={c.id}
                    className={cn("cursor-pointer", detalhe?.id === c.id && "bg-accent/50")}
                    onClick={() => {
                      setFormConsulta({ ...formConsulta, numero: c.numero });
                      if (formConsulta.dataReferencia) consultarDetalhe(c.numero, formConsulta.dataReferencia, formConsulta.limiarDias);
                    }}
                  >
                    <TableCell className="font-mono text-xs">{c.numero}</TableCell>
                    <TableCell>{c.fornecedor}</TableCell>
                    <TableCell className="font-mono text-xs">{dataBr(c.dataVencimento)}</TableCell>
                    <TableCell className="text-right font-mono">{brl(c.valorOriginal)}</TableCell>
                    <TableCell className="text-right font-mono font-medium">{brl(c.valorAtual)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Detalhe — marcos contratuais */}
      {detalhe && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>Marcos contratuais — {detalhe.numero}</CardTitle>
                <CardDescription>{detalhe.fornecedor} · {detalhe.objeto}</CardDescription>
              </div>
              <Badge variant="secondary" className={cn("font-normal", detalhe.emAlerta ? "text-chart-4" : "text-chart-2")}>
                {detalhe.diasParaVencer >= 0 ? `Vence em ${detalhe.diasParaVencer} dia(s)` : `Vencido há ${Math.abs(detalhe.diasParaVencer)} dia(s)`}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <ol className="relative space-y-4 border-l border-border pl-4">
              {detalhe.marcos.map((m, i) => (
                <li key={i} className="relative">
                  <span className={cn("absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ring-4 ring-card", m.tipo === "ALERTA_VENCIMENTO" ? "bg-chart-4" : "bg-chart-2")} />
                  <div className="text-sm font-medium">{ROTULO_MARCO[m.tipo] ?? m.tipo} <span className="font-mono text-xs text-muted-foreground">— {dataBr(m.data)}</span></div>
                  <div className="text-xs text-muted-foreground">{m.descricao}</div>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      )}

      {/* Ações — consultar marcos */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Consultar marcos e alerta</CardTitle>
              <CardDescription>Escolha o contrato, a data de referência e o limiar de alerta.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Número do contrato</Label>
              <Input value={formConsulta.numero} onChange={(e) => setFormConsulta({ ...formConsulta, numero: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data de referência</Label>
              <Input placeholder="2026-07-22" value={formConsulta.dataReferencia} onChange={(e) => setFormConsulta({ ...formConsulta, dataReferencia: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Limiar de alerta (dias)</Label>
              <Input placeholder="90" value={formConsulta.limiarDias} onChange={(e) => setFormConsulta({ ...formConsulta, limiarDias: e.target.value })} />
            </div>
          </div>
          <Button
            onClick={() => consultarDetalhe(formConsulta.numero, formConsulta.dataReferencia, formConsulta.limiarDias)}
            disabled={consultando || !formConsulta.numero || !formConsulta.dataReferencia}
          >
            {consultando ? "Consultando..." : "Consultar marcos"}
          </Button>
          {erroConsulta && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{erroConsulta}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Ações — aplicar reajuste */}
      <Card>
        <CardHeader>
          <CardTitle>Aplicar reajuste</CardTitle>
          <CardDescription>Percentual do índice (ex.: IPC-FIPE) informado na hora.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Número do contrato</Label>
              <Input value={formReajuste.numero} onChange={(e) => setFormReajuste({ ...formReajuste, numero: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Percentual do índice (%)</Label>
              <Input placeholder="4,5" value={formReajuste.percentualIndice} onChange={(e) => setFormReajuste({ ...formReajuste, percentualIndice: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data de aplicação</Label>
              <Input placeholder="2026-07-22" value={formReajuste.dataAplicacao} onChange={(e) => setFormReajuste({ ...formReajuste, dataAplicacao: e.target.value })} />
            </div>
          </div>
          <Button onClick={aplicarReajuste} disabled={enviandoReajuste || !formReajuste.numero || !formReajuste.percentualIndice || !formReajuste.dataAplicacao}>
            {enviandoReajuste ? "Aplicando..." : "Aplicar reajuste"}
          </Button>
          {erroReajuste && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao aplicar</AlertTitle>
              <AlertDescription>{erroReajuste}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Ações — cadastrar contrato */}
      <Card>
        <CardHeader>
          <CardTitle>Cadastrar contrato</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Número</Label>
              <Input placeholder="CT-2026-001" value={formContrato.numero} onChange={(e) => setFormContrato({ ...formContrato, numero: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Fornecedor</Label>
              <Input value={formContrato.fornecedor} onChange={(e) => setFormContrato({ ...formContrato, fornecedor: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Objeto</Label>
              <Input placeholder="Manutenção predial" value={formContrato.objeto} onChange={(e) => setFormContrato({ ...formContrato, objeto: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Valor original (R$)</Label>
              <Input placeholder="120000,00" value={formContrato.valorOriginal} onChange={(e) => setFormContrato({ ...formContrato, valorOriginal: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data de início</Label>
              <Input placeholder="2026-01-01" value={formContrato.dataInicio} onChange={(e) => setFormContrato({ ...formContrato, dataInicio: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data de vencimento</Label>
              <Input placeholder="2026-12-31" value={formContrato.dataVencimento} onChange={(e) => setFormContrato({ ...formContrato, dataVencimento: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Índice de reajuste</Label>
              <Input value={formContrato.indiceReajuste} onChange={(e) => setFormContrato({ ...formContrato, indiceReajuste: e.target.value })} />
            </div>
          </div>
          <Button
            onClick={cadastrarContrato}
            disabled={enviandoContrato || !formContrato.numero || !formContrato.fornecedor || !formContrato.objeto || !formContrato.valorOriginal || !formContrato.dataInicio || !formContrato.dataVencimento}
          >
            {enviandoContrato ? "Gravando..." : "Cadastrar"}
          </Button>
          {erroContrato && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao cadastrar</AlertTitle>
              <AlertDescription>{erroContrato}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
