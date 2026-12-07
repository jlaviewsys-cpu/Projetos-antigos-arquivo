"use client";
// R07 — Férias + provisões financeiras, em layout de dashboard (mesmo padrão da Folha):
// KPIs no topo, "Relatório de escala" + gráfico de saldo por empregado lado a lado, ações
// (acúmulo / programar férias) abaixo. provisao_ferias é um livro-razão simples (eventos
// ACUMULO mensal / PAGAMENTO ao programar férias, cada um já com o saldo resultante) — não é
// partida dobrada completa (isso é escopo do R22). O bloqueio real acontece na RPC
// programar_ferias: não deixa pagar mais férias do que a provisão acumulada cobre (evidência
// de "provisão atualizada" funcionando de verdade).
import { useEffect, useState } from "react";
import { AlertCircle, CalendarDays, CheckCircle2, PiggyBank, PlaneTakeoff } from "lucide-react";
import type { AvisoFerias, EventoAcumuloProvisao, IndicadoresProvisao, ProgramacaoFerias, SaldoProvisaoEmpregado } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { BarCompare } from "@/components/bar-compare";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (v: string) => new Date(v + "T00:00:00").toLocaleDateString("pt-BR");

export default function Ferias() {
  const [indicadores, setIndicadores] = useState<IndicadoresProvisao>({ totalProvisionado: 0, quantidadeEmpregados: 0 });
  const [saldos, setSaldos] = useState<SaldoProvisaoEmpregado[]>([]);
  const [escala, setEscala] = useState<ProgramacaoFerias[]>([]);

  const [formAcumulo, setFormAcumulo] = useState({ matricula: "", competencia: "" });
  const [enviandoAcumulo, setEnviandoAcumulo] = useState(false);
  const [erroAcumulo, setErroAcumulo] = useState<string>();
  const [ultimoAcumulo, setUltimoAcumulo] = useState<EventoAcumuloProvisao>();

  const [formFerias, setFormFerias] = useState({ matricula: "", dataInicio: "", dias: "" });
  const [enviandoFerias, setEnviandoFerias] = useState(false);
  const [erroFerias, setErroFerias] = useState<string>();
  const [aviso, setAviso] = useState<AvisoFerias>();

  async function carregarTudo() {
    try {
      const [rProvisoes, rEscala] = await Promise.all([
        fetch("/api/folha/ferias/provisoes").then((r) => r.json()),
        fetch("/api/folha/ferias/escala").then((r) => r.json()),
      ]);
      if (rProvisoes.ok) {
        setIndicadores(rProvisoes.data.indicadores);
        setSaldos(rProvisoes.data.saldos);
      }
      if (rEscala.ok) setEscala(rEscala.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  async function acumular() {
    setErroAcumulo(undefined);
    setUltimoAcumulo(undefined);
    setEnviandoAcumulo(true);
    try {
      const r = await fetch(`/api/folha/empregados/${encodeURIComponent(formAcumulo.matricula)}/provisao-ferias/acumular`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ competencia: formAcumulo.competencia }),
      });
      const j = await r.json();
      if (!j.ok) setErroAcumulo(j.error?.mensagem);
      else {
        setUltimoAcumulo(j.data);
        setFormAcumulo({ ...formAcumulo, competencia: "" });
        await carregarTudo();
      }
    } catch {
      setErroAcumulo("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoAcumulo(false); }
  }

  async function programar() {
    setErroFerias(undefined);
    setAviso(undefined);
    setEnviandoFerias(true);
    try {
      const r = await fetch(`/api/folha/empregados/${encodeURIComponent(formFerias.matricula)}/ferias`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataInicio: formFerias.dataInicio, dias: Number(formFerias.dias) }),
      });
      const j = await r.json();
      if (!j.ok) setErroFerias(j.error?.mensagem);
      else {
        setAviso(j.data);
        setFormFerias({ matricula: formFerias.matricula, dataInicio: "", dias: "" });
        await carregarTudo();
      }
    } catch {
      setErroFerias("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoFerias(false); }
  }

  const totalPago = escala.reduce((s, p) => s + p.valorPago, 0);
  const kpis = [
    { label: "Total provisionado", valor: brl(indicadores.totalProvisionado), nota: "1/12 avos + 1/3 constitucional", icon: PiggyBank },
    { label: "Empregados com provisão", valor: String(indicadores.quantidadeEmpregados), nota: "saldo > 0 em provisao_ferias", icon: CalendarDays },
    { label: "Férias programadas", valor: String(escala.length), nota: `${brl(totalPago)} pagos ao total`, icon: PlaneTakeoff },
  ];

  const topSaldos = [...saldos].sort((a, b) => b.saldo - a.saldo).slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
          <PlaneTakeoff className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo 02 · R07</p>
          <h1 className="text-2xl font-semibold tracking-tight">Férias e provisões</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Registrar o acúmulo mensal de provisão e depois programar férias — o sistema{" "}
            <strong className="text-foreground">bloqueia</strong> o pagamento se a provisão acumulada
            não cobrir o valor, provando que a provisão é atualizada de verdade.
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

      {/* Relatório de escala + saldo por empregado */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Relatório de escala</CardTitle>
            <CardDescription>Férias programadas, com o valor efetivamente pago em cada uma.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Empregado</TableHead>
                  <TableHead>Início</TableHead>
                  <TableHead>Fim</TableHead>
                  <TableHead>Dias</TableHead>
                  <TableHead className="text-right">Valor pago</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {escala.length === 0 && <TableRow><TableCell colSpan={5} className="text-muted-foreground">Nenhuma férias programada ainda.</TableCell></TableRow>}
                {escala.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{p.empregado.nome} ({p.empregado.matricula})</TableCell>
                    <TableCell className="font-mono text-xs">{dataBr(p.dataInicio)}</TableCell>
                    <TableCell className="font-mono text-xs">{dataBr(p.dataFim)}</TableCell>
                    <TableCell>{p.dias}</TableCell>
                    <TableCell className="text-right font-mono">{brl(p.valorPago)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Saldo de provisão</CardTitle>
            <CardDescription>Maiores saldos por empregado.</CardDescription>
          </CardHeader>
          <CardContent>
            {topSaldos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma provisão registrada ainda.</p>
            ) : (
              <BarCompare
                items={topSaldos.map((s, i) => ({ label: `${s.empregado.nome} (${s.empregado.matricula})`, value: s.saldo, tone: ((i % 5) + 1) as 1 | 2 | 3 | 4 | 5 }))}
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Ações — acúmulo de provisão */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <PiggyBank className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Registrar acúmulo mensal de provisão</CardTitle>
              <CardDescription>Empregado precisa já existir (calcule ao menos um holerite em /folha antes).</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Matrícula</Label>
              <Input value={formAcumulo.matricula} onChange={(e) => setFormAcumulo({ ...formAcumulo, matricula: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Competência (AAAA-MM)</Label>
              <Input placeholder="2026-01" value={formAcumulo.competencia} onChange={(e) => setFormAcumulo({ ...formAcumulo, competencia: e.target.value })} />
            </div>
          </div>
          <Button onClick={acumular} disabled={enviandoAcumulo || !formAcumulo.matricula || !formAcumulo.competencia}>
            {enviandoAcumulo ? "Gravando..." : "Registrar acúmulo"}
          </Button>

          {erroAcumulo && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Acúmulo NÃO gravado</AlertTitle>
              <AlertDescription>{erroAcumulo}</AlertDescription>
            </Alert>
          )}

          {ultimoAcumulo && (
            <Alert className="border-chart-2/30 bg-chart-2/10">
              <CheckCircle2 className="text-chart-2" />
              <AlertTitle className="text-chart-2">Provisão atualizada</AlertTitle>
              <AlertDescription>
                {ultimoAcumulo.empregado.nome} ({ultimoAcumulo.competencia}): {brl(ultimoAcumulo.saldoAnterior)} + {brl(ultimoAcumulo.valor)} = {brl(ultimoAcumulo.saldoNovo)}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Ações — programar férias */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
              <PlaneTakeoff className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Programar férias</CardTitle>
              <CardDescription>Se o valor das férias exceder a provisão acumulada, a liquidação é bloqueada.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Matrícula</Label>
              <Input value={formFerias.matricula} onChange={(e) => setFormFerias({ ...formFerias, matricula: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data de início</Label>
              <Input placeholder="2026-08-01" value={formFerias.dataInicio} onChange={(e) => setFormFerias({ ...formFerias, dataInicio: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Dias (1–30)</Label>
              <Input placeholder="30" value={formFerias.dias} onChange={(e) => setFormFerias({ ...formFerias, dias: e.target.value })} />
            </div>
          </div>
          <Button onClick={programar} disabled={enviandoFerias || !formFerias.matricula || !formFerias.dataInicio || !formFerias.dias}>
            {enviandoFerias ? "Programando..." : "Programar férias"}
          </Button>

          {erroFerias && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Férias NÃO programadas (bloqueado)</AlertTitle>
              <AlertDescription>{erroFerias}</AlertDescription>
            </Alert>
          )}

          {aviso && (
            <Alert className="border-chart-2/30 bg-chart-2/10">
              <CheckCircle2 className="text-chart-2" />
              <AlertTitle className="text-chart-2">Aviso de férias</AlertTitle>
              <AlertDescription>
                <div className="mt-1 space-y-1 font-mono text-xs">
                  <div className="font-sans text-sm"><strong className="text-foreground">{aviso.empregado.nome}</strong> ({aviso.empregado.matricula})</div>
                  <div>Período: {dataBr(aviso.dataInicio)} a {dataBr(aviso.dataFim)} ({aviso.dias} dias)</div>
                  <div>Valor a pagar: {brl(aviso.valorPago)}</div>
                  <div>Saldo de provisão após o pagamento: {brl(aviso.saldoProvisaoApos)}</div>
                </div>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
