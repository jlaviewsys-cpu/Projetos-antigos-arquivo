"use client";
// R27 — Monitor de integração SIAFEM/SIGEFE (fluxo simulado, conforme o edital).
// Evidência exigida: tela de monitoramento com status de envio/retorno.
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Radio, Send, XCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface StatusIntegracao {
  id: string;
  enviadoEm: string;
  status: "enviado" | "retorno_ok" | "retorno_erro";
  retornoEm?: string;
  mensagem?: string;
}

const ROTULO: Record<StatusIntegracao["status"], { texto: string; className: string }> = {
  enviado: { texto: "Enviado — aguardando retorno", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30" },
  retorno_ok: { texto: "Retorno OK — registrado", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" },
  retorno_erro: { texto: "Retorno com ERRO", className: "bg-destructive/15 text-destructive border-destructive/30" },
};

export default function MonitorSiafem() {
  const [form, setForm] = useState({ empenho: "", valor: "", favorecido: "", competencia: "" });
  const [fila, setFila] = useState<StatusIntegracao[]>([]);
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);
  const [persistencia, setPersistencia] = useState<{ persistido: boolean; aviso?: string }>();

  async function atualizar() {
    try {
      const r = await fetch("/api/siafem/monitor");
      const j = await r.json();
      if (j.ok) setFila(j.data);
    } catch { /* API fora do ar; o polling tenta de novo */ }
  }

  useEffect(() => {
    atualizar();
    const t = setInterval(atualizar, 2000); // polling: o retorno chega ~3s após o envio
    return () => clearInterval(t);
  }, []);

  async function enviar() {
    setErro(undefined); setEnviando(true); setPersistencia(undefined);
    try {
      const r = await fetch("/api/siafem/liquidacoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, valor: Number(String(form.valor).replace(",", ".")) }),
      });
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else {
        setPersistencia({ persistido: j.data.persistido, aviso: j.data.avisoPersistencia });
        await atualizar();
      }
    } catch {
      setErro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviando(false); }
  }

  const enviados = fila.length;
  const aguardando = fila.filter((s) => s.status === "enviado").length;
  const retornoOk = fila.filter((s) => s.status === "retorno_ok").length;
  const retornoErro = fila.filter((s) => s.status === "retorno_erro").length;

  const kpis = [
    { label: "Total enviados", valor: String(enviados), icon: Radio },
    { label: "Aguardando retorno", valor: String(aguardando), icon: Clock },
    { label: "Retorno OK", valor: String(retornoOk), icon: CheckCircle2 },
    { label: "Retorno com erro", valor: String(retornoErro), icon: XCircle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
          <Radio className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo 05 · R27</p>
          <h1 className="text-2xl font-semibold tracking-tight">SIAFEM / SIGEFE</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Fluxo de liquidação <strong className="text-foreground">simulado</strong> (conforme exigido pelo
            edital para este requisito). O retorno valida o dado enviado: empenho fora do padrão, valor não
            positivo ou competência inválida geram <em>retorno com erro</em> explicado — teste com qualquer dado.
          </p>
        </div>
      </div>

      {/* KPIs */}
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

      <Card>
        <CardHeader>
          <CardTitle>Monitor de envio e retorno</CardTitle>
          <CardDescription>Atualiza automaticamente a cada 2s.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Protocolo</TableHead>
                <TableHead>Enviado em</TableHead>
                <TableHead>Retorno em</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Mensagem</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fila.length === 0 && (
                <TableRow><TableCell colSpan={5} className="text-muted-foreground">Nenhum envio ainda. Preencha o formulário abaixo.</TableCell></TableRow>
              )}
              {fila.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono text-xs">{s.id}</TableCell>
                  <TableCell className="font-mono text-xs">{new Date(s.enviadoEm).toLocaleTimeString("pt-BR")}</TableCell>
                  <TableCell className="font-mono text-xs">{s.retornoEm ? new Date(s.retornoEm).toLocaleTimeString("pt-BR") : "—"}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={ROTULO[s.status].className}>{ROTULO[s.status].texto}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{s.mensagem}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Nova liquidação</CardTitle>
              <CardDescription>Envie um empenho para o monitor de envio/retorno.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="empenho">Empenho</Label>
              <Input id="empenho" placeholder="2026NE000123" value={form.empenho} onChange={(e) => setForm({ ...form, empenho: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="valor">Valor</Label>
              <Input id="valor" placeholder="1500,50" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="favorecido">Favorecido</Label>
              <Input id="favorecido" value={form.favorecido} onChange={(e) => setForm({ ...form, favorecido: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="competencia">Competência</Label>
              <Input id="competencia" placeholder="2026-07" value={form.competencia} onChange={(e) => setForm({ ...form, competencia: e.target.value })} />
            </div>
          </div>
          <Button onClick={enviar} disabled={enviando}>
            <Send className="h-4 w-4" />
            {enviando ? "Transmitindo..." : "Enviar liquidação"}
          </Button>

          {erro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao enviar</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}

          {persistencia && (
            <Alert className={persistencia.persistido ? "border-emerald-500/30 bg-emerald-500/10" : "border-amber-500/30 bg-amber-500/10"}>
              <AlertDescription className={persistencia.persistido ? "text-emerald-700 dark:text-emerald-400" : "text-amber-700 dark:text-amber-400"}>
                {persistencia.persistido
                  ? "Liquidação gravada no Supabase (liquidacao_siafem + audit_log)."
                  : `Envio simulado exibido, mas NÃO persistido: ${persistencia.aviso ?? "motivo desconhecido"}`}
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
