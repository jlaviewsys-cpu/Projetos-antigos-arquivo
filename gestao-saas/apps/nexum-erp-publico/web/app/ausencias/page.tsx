"use client";
// R11 — Ausências e impacto no cálculo de benefícios, em layout de dashboard (mesmo padrão da
// Folha/Férias): KPIs no topo, "Consultas recentes" (acumuladas na sessão) + detalhe do impacto
// selecionado, ações (registrar ausência / regra / calcular impacto) abaixo. A regra de quais
// tipos de ausência reduzem o benefício é parametrizável (mesmo espírito de RegrasFolha/R01):
// mudar os toggles e recalcular muda o valor pago na hora, para os MESMOS dados de ausência —
// essa é a evidência exigida ("regra parametrizada e impactos no cálculo"), visível sem reload.
import { useState } from "react";
import { AlertCircle, CalendarOff, CheckCircle2, Settings2, Wallet2 } from "lucide-react";
import type { ImpactoBeneficio, TipoAusencia } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { BarCompare } from "@/components/bar-compare";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (v: string) => new Date(v + "T00:00:00").toLocaleDateString("pt-BR");
const chave = (i: Pick<ImpactoBeneficio, "competencia"> & { empregado: { matricula: string } }) =>
  `${i.empregado.matricula}·${i.competencia}`;

const TIPOS: TipoAusencia[] = ["INJUSTIFICADA", "JUSTIFICADA", "ATESTADO"];

export default function Ausencias() {
  const [formAusencia, setFormAusencia] = useState({ matricula: "", data: "", tipo: "INJUSTIFICADA" as TipoAusencia, dias: "" });
  const [enviandoAusencia, setEnviandoAusencia] = useState(false);
  const [erroAusencia, setErroAusencia] = useState<string>();
  const [ausenciaOk, setAusenciaOk] = useState(false);

  const [regra, setRegra] = useState({
    valorBeneficioMensal: "600",
    diasUteisMes: "22",
    tiposQueReduzem: { INJUSTIFICADA: true, JUSTIFICADA: false, ATESTADO: false } as Record<TipoAusencia, boolean>,
  });

  const [matriculaConsulta, setMatriculaConsulta] = useState("");
  const [competencia, setCompetencia] = useState("");
  const [calculando, setCalculando] = useState(false);
  const [erroCalculo, setErroCalculo] = useState<string>();
  // Acumulados na sessão — alimentam KPIs e "Consultas recentes".
  const [impactos, setImpactos] = useState<ImpactoBeneficio[]>([]);
  const [impacto, setImpacto] = useState<ImpactoBeneficio>();

  async function registrarAusencia() {
    setErroAusencia(undefined);
    setAusenciaOk(false);
    setEnviandoAusencia(true);
    try {
      const r = await fetch(`/api/folha/empregados/${encodeURIComponent(formAusencia.matricula)}/ausencias`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: formAusencia.data, tipo: formAusencia.tipo, dias: Number(formAusencia.dias) }),
      });
      const j = await r.json();
      if (!j.ok) setErroAusencia(j.error?.mensagem);
      else {
        setAusenciaOk(true);
        setFormAusencia({ ...formAusencia, data: "", dias: "" });
      }
    } catch {
      setErroAusencia("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoAusencia(false); }
  }

  async function calcularImpacto() {
    setErroCalculo(undefined);
    setCalculando(true);
    try {
      const tiposSelecionados = TIPOS.filter((t) => regra.tiposQueReduzem[t]);
      const params = new URLSearchParams({
        competencia,
        valorBeneficioMensal: regra.valorBeneficioMensal,
        diasUteisMes: regra.diasUteisMes,
        tiposQueReduzem: tiposSelecionados.join(","),
      });
      const r = await fetch(`/api/folha/empregados/${encodeURIComponent(matriculaConsulta)}/beneficio?${params.toString()}`);
      const j = await r.json();
      if (!j.ok) setErroCalculo(j.error?.mensagem);
      else {
        const novo: ImpactoBeneficio = j.data;
        setImpacto(novo);
        setImpactos((prev) => [novo, ...prev.filter((i) => chave(i) !== chave(novo))]);
      }
    } catch {
      setErroCalculo("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setCalculando(false); }
  }

  const totalPago = impactos.reduce((s, i) => s + i.valorPago, 0);
  const totalDescontado = impactos.reduce((s, i) => s + (Number(regra.valorBeneficioMensal) - i.valorPago), 0);
  const kpis = [
    { label: "Consultas nesta sessão", valor: String(impactos.length), nota: "empregado × competência", icon: CalendarOff },
    { label: "Total pago", valor: brl(totalPago), nota: `${impactos.length} benefício${impactos.length === 1 ? "" : "s"} calculado${impactos.length === 1 ? "" : "s"}`, icon: Wallet2 },
    { label: "Total descontado por ausência", valor: brl(Math.max(0, totalDescontado)), nota: "vs. valor integral do benefício", icon: Settings2 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-4/15 text-chart-4">
          <CalendarOff className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo 03 · R11</p>
          <h1 className="text-2xl font-semibold tracking-tight">Ausências e benefícios</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Registrar ausências e calcular o impacto no benefício mensal (ex.: vale-refeição), pago
            proporcional aos dias úteis do mês. A regra de quais tipos de ausência descontam o
            benefício é <strong className="text-foreground">parametrizável</strong> — mude os toggles
            abaixo e recalcule para ver o mesmo mês produzir valores diferentes.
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

      {/* Consultas recentes */}
      <Card>
        <CardHeader>
          <CardTitle>Consultas recentes</CardTitle>
          <CardDescription>Calculadas nesta sessão. Clique numa linha para ver o detalhe abaixo.</CardDescription>
        </CardHeader>
        <CardContent>
          {impactos.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum impacto calculado ainda — use <strong className="text-foreground">Calcular impacto</strong> mais abaixo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Empregado</TableHead>
                  <TableHead>Competência</TableHead>
                  <TableHead>Dias descontados</TableHead>
                  <TableHead className="text-right">Valor pago</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {impactos.map((i) => {
                  const ativo = impacto && chave(impacto) === chave(i);
                  return (
                    <TableRow key={chave(i)} onClick={() => setImpacto(i)} className={cn("cursor-pointer", ativo && "bg-accent/50")}>
                      <TableCell>{i.empregado.nome} ({i.empregado.matricula})</TableCell>
                      <TableCell className="font-mono text-xs">{i.competencia}</TableCell>
                      <TableCell>{i.diasDescontados}</TableCell>
                      <TableCell className="text-right font-mono">{brl(i.valorPago)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Detalhe do impacto selecionado */}
      {impacto && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Ausências do mês — {impacto.empregado.nome}</CardTitle>
              <CardDescription>{impacto.competencia} · {impacto.explicacao}</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Dias</TableHead>
                    <TableHead>Contou no desconto?</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {impacto.ausencias.length === 0 && (
                    <TableRow><TableCell colSpan={4} className="text-muted-foreground">Nenhuma ausência registrada nesse mês.</TableCell></TableRow>
                  )}
                  {impacto.ausencias.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell className="font-mono text-xs">{dataBr(a.data)}</TableCell>
                      <TableCell>{a.tipo}</TableCell>
                      <TableCell>{a.dias}</TableCell>
                      <TableCell>
                        {impacto.regra.tiposQueReduzem.includes(a.tipo) ? <Badge variant="destructive">Sim</Badge> : <Badge variant="secondary">Não</Badge>}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Valor integral × pago</CardTitle>
              <CardDescription>Efeito do desconto por ausência.</CardDescription>
            </CardHeader>
            <CardContent>
              <BarCompare
                items={[
                  { label: "Valor integral", value: Number(regra.valorBeneficioMensal), tone: 5 },
                  { label: "Valor pago", value: impacto.valorPago, tone: impacto.valorPago < Number(regra.valorBeneficioMensal) ? 4 : 2 },
                ]}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {/* Ações — registrar ausência */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-4/15 text-chart-4">
              <CalendarOff className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Registrar ausência</CardTitle>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Matrícula</Label>
              <Input value={formAusencia.matricula} onChange={(e) => setFormAusencia({ ...formAusencia, matricula: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data</Label>
              <Input placeholder="2026-07-10" value={formAusencia.data} onChange={(e) => setFormAusencia({ ...formAusencia, data: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={formAusencia.tipo} onValueChange={(v) => setFormAusencia({ ...formAusencia, tipo: v as TipoAusencia })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="INJUSTIFICADA">Injustificada</SelectItem>
                  <SelectItem value="JUSTIFICADA">Justificada</SelectItem>
                  <SelectItem value="ATESTADO">Atestado</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Dias</Label>
              <Input placeholder="1" value={formAusencia.dias} onChange={(e) => setFormAusencia({ ...formAusencia, dias: e.target.value })} />
            </div>
          </div>
          <Button onClick={registrarAusencia} disabled={enviandoAusencia || !formAusencia.matricula || !formAusencia.data || !formAusencia.dias}>
            {enviandoAusencia ? "Gravando..." : "Registrar ausência"}
          </Button>

          {erroAusencia && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Ausência NÃO gravada</AlertTitle>
              <AlertDescription>{erroAusencia}</AlertDescription>
            </Alert>
          )}
          {ausenciaOk && (
            <Alert className="border-chart-2/30 bg-chart-2/10">
              <CheckCircle2 className="text-chart-2" />
              <AlertDescription className="text-chart-2">Ausência gravada.</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Ações — regra + calcular impacto */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
              <Settings2 className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Regra do benefício (parametrizável)</CardTitle>
              <CardDescription>Mude qualquer campo abaixo e clique em "Calcular impacto" de novo para ver o resultado mudar.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Valor do benefício mensal (R$)</Label>
              <Input value={regra.valorBeneficioMensal} onChange={(e) => setRegra({ ...regra, valorBeneficioMensal: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Dias úteis no mês</Label>
              <Input value={regra.diasUteisMes} onChange={(e) => setRegra({ ...regra, diasUteisMes: e.target.value })} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Quais tipos de ausência descontam o benefício?</Label>
            <div className="flex flex-wrap gap-6">
              {TIPOS.map((t) => (
                <div key={t} className="flex items-center gap-2">
                  <Switch
                    checked={regra.tiposQueReduzem[t]}
                    onCheckedChange={(v) => setRegra({ ...regra, tiposQueReduzem: { ...regra.tiposQueReduzem, [t]: v } })}
                  />
                  <span className="text-sm">{t}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 border-t pt-4">
            <div className="space-y-1.5">
              <Label>Matrícula</Label>
              <Input value={matriculaConsulta} onChange={(e) => setMatriculaConsulta(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Competência (AAAA-MM)</Label>
              <Input placeholder="2026-07" value={competencia} onChange={(e) => setCompetencia(e.target.value)} />
            </div>
          </div>
          <Button onClick={calcularImpacto} disabled={calculando || !matriculaConsulta || !competencia}>
            {calculando ? "Calculando..." : "Calcular impacto"}
          </Button>

          {erroCalculo && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertDescription>{erroCalculo}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
