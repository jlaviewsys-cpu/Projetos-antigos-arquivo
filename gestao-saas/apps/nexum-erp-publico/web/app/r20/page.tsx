"use client";
// R20 — Triplo check (3-way matching): confere pedido (empenho) × nota fiscal ×
// recebimento e bloqueia a liquidação quando há divergência de quantidade ou
// valor. Evidência exigida: relatório de conferência fiscal apontando a não
// conformidade + o bloqueio do fluxo. Reaproveita os dados do R22 (empenho,
// nota_fiscal) — a única tabela nova é `recebimento`.
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ClipboardCheck, XCircle } from "lucide-react";
import type { NotaFiscal, ResultadoConferencia } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function ConferenciaFiscal() {
  const [notas, setNotas] = useState<NotaFiscal[]>([]);
  const [relatorio, setRelatorio] = useState<ResultadoConferencia[]>([]);

  const [notaFiscalId, setNotaFiscalId] = useState("");
  const [quantidadeRecebida, setQuantidadeRecebida] = useState("");
  const [valorRecebido, setValorRecebido] = useState("");

  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();
  const [ultimoResultado, setUltimoResultado] = useState<ResultadoConferencia>();

  const [tentativaPorNota, setTentativaPorNota] = useState<Record<string, string>>({});
  const [tentandoLiquidar, setTentandoLiquidar] = useState<string>();

  async function carregarTudo() {
    try {
      const [rNotas, rRelatorio] = await Promise.all([
        fetch("/api/r22/notas?pendentes=true").then((r) => r.json()),
        fetch("/api/r22/recebimentos").then((r) => r.json()),
      ]);
      if (rNotas.ok) setNotas(rNotas.data);
      if (rRelatorio.ok) setRelatorio(rRelatorio.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  async function registrarRecebimento() {
    setErro(undefined);
    setUltimoResultado(undefined);
    setEnviando(true);
    try {
      const r = await fetch("/api/r22/recebimentos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notaFiscalId,
          quantidadeRecebida: Number(String(quantidadeRecebida).replace(",", ".")),
          valorRecebido: Number(String(valorRecebido).replace(",", ".")),
        }),
      });
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else {
        setUltimoResultado(j.data);
        setNotaFiscalId("");
        setQuantidadeRecebida("");
        setValorRecebido("");
        await carregarTudo();
      }
    } catch {
      setErro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviando(false); }
  }

  async function tentarLiquidar(numeroNota: string, notaFiscalIdAlvo: string) {
    setTentandoLiquidar(numeroNota);
    setTentativaPorNota((prev) => ({ ...prev, [numeroNota]: "" }));
    try {
      const r = await fetch("/api/r22/liquidar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notaFiscalId: notaFiscalIdAlvo }),
      });
      const j = await r.json();
      setTentativaPorNota((prev) => ({
        ...prev,
        [numeroNota]: j.ok ? "Liquidação aceita — sem bloqueio." : (j.error?.mensagem ?? "Bloqueado."),
      }));
      if (j.ok) await carregarTudo();
    } catch {
      setTentativaPorNota((prev) => ({ ...prev, [numeroNota]: "API indisponível." }));
    } finally { setTentandoLiquidar(undefined); }
  }

  const totalConferido = relatorio.length;
  const okCount = relatorio.filter((c) => !c.divergente).length;
  const divergentesCount = relatorio.filter((c) => c.divergente).length;

  const kpis = [
    { label: "Conferências realizadas", valor: String(totalConferido), icon: ClipboardCheck },
    { label: "Conferem (OK)", valor: String(okCount), icon: CheckCircle2 },
    { label: "Divergentes (bloqueadas)", valor: String(divergentesCount), icon: XCircle },
    { label: "Notas pendentes de recebimento", valor: String(notas.length), icon: ClipboardCheck },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
          <ClipboardCheck className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo 08 · R20</p>
          <h1 className="text-2xl font-semibold tracking-tight">Conferência fiscal</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Registrar o recebimento de uma nota fiscal confere <strong className="text-foreground">pedido × nota × recebimento</strong>
            (triplo check). Se houver divergência de quantidade ou valor, a nota fica marcada e{" "}
            <strong className="text-foreground">a liquidação é bloqueada</strong> — tente liquidar uma nota
            divergente no relatório abaixo para ver o bloqueio ao vivo.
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
          <CardTitle>Relatório de conferência fiscal</CardTitle>
          <CardDescription>Todas as conferências já feitas — tente liquidar uma nota divergente para ver o bloqueio.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nota fiscal</TableHead>
                <TableHead>Pedido</TableHead>
                <TableHead>Qtd. (nota / receb. / pedido)</TableHead>
                <TableHead>Valor (nota / receb.)</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {relatorio.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-muted-foreground">Nenhuma conferência registrada ainda.</TableCell></TableRow>
              )}
              {relatorio.map((c) => (
                <TableRow key={`${c.nota.numero}-${c.pedido.numero}`}>
                  <TableCell className="font-mono text-xs">{c.nota.numero}</TableCell>
                  <TableCell className="font-mono text-xs">{c.pedido.numero}</TableCell>
                  <TableCell>{c.nota.quantidade} / {c.recebimento.quantidade} / {c.pedido.quantidade}</TableCell>
                  <TableCell>{brl(c.nota.valor)} / {brl(c.recebimento.valor)}</TableCell>
                  <TableCell>
                    {c.divergente ? <Badge variant="destructive">Divergente</Badge> : <Badge variant="secondary">OK</Badge>}
                  </TableCell>
                  <TableCell>
                    {c.divergente && (
                      <div className="space-y-1">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={tentandoLiquidar === c.nota.numero}
                          onClick={() => {
                            const nota = notas.find((n) => n.numero === c.nota.numero);
                            if (nota) tentarLiquidar(c.nota.numero, nota.id);
                          }}
                        >
                          {tentandoLiquidar === c.nota.numero ? "Tentando..." : "Tentar liquidar"}
                        </Button>
                        {tentativaPorNota[c.nota.numero] && (
                          <div className="text-xs text-destructive max-w-xs">{tentativaPorNota[c.nota.numero]}</div>
                        )}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Registrar recebimento</CardTitle>
          <CardDescription>Selecione a nota fiscal e informe o que de fato chegou.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-1">
              <Label>Nota fiscal pendente</Label>
              <Select value={notaFiscalId} onValueChange={setNotaFiscalId}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {notas.map((n) => (
                    <SelectItem key={n.id} value={n.id}>{n.numero} — qtd {n.quantidade} ({brl(n.valor)})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Quantidade recebida</Label>
              <Input placeholder="1" value={quantidadeRecebida} onChange={(e) => setQuantidadeRecebida(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Valor recebido (R$)</Label>
              <Input placeholder="5000,00" value={valorRecebido} onChange={(e) => setValorRecebido(e.target.value)} />
            </div>
          </div>
          <Button onClick={registrarRecebimento} disabled={enviando || !notaFiscalId}>
            {enviando ? "Conferindo..." : "Registrar recebimento e conferir"}
          </Button>

          {notas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma nota fiscal pendente. Cadastre uma em /r22.</p>}

          {erro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao registrar</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}

          {ultimoResultado && (
            <Alert className={ultimoResultado.divergente ? "border-destructive/30 bg-destructive/10" : "border-chart-2/30 bg-chart-2/10"}>
              {ultimoResultado.divergente ? <XCircle className="text-destructive" /> : <CheckCircle2 className="text-chart-2" />}
              <AlertTitle className={ultimoResultado.divergente ? "text-destructive" : "text-chart-2"}>
                {ultimoResultado.divergente ? "Divergência encontrada — liquidação será bloqueada" : "Pedido, nota e recebimento conferem"}
              </AlertTitle>
              <AlertDescription>
                <div className="mt-2 grid gap-4 sm:grid-cols-3 font-mono text-xs">
                  <div>
                    <div className="font-sans font-medium text-foreground">Pedido (empenho {ultimoResultado.pedido.numero})</div>
                    <div>Quantidade: {ultimoResultado.pedido.quantidade}</div>
                    <div>Valor: {brl(ultimoResultado.pedido.valor)}</div>
                  </div>
                  <div>
                    <div className="font-sans font-medium text-foreground">Nota fiscal {ultimoResultado.nota.numero}</div>
                    <div>Quantidade: {ultimoResultado.nota.quantidade}</div>
                    <div>Valor: {brl(ultimoResultado.nota.valor)}</div>
                  </div>
                  <div>
                    <div className="font-sans font-medium text-foreground">Recebimento</div>
                    <div>Quantidade: {ultimoResultado.recebimento.quantidade}</div>
                    <div>Valor: {brl(ultimoResultado.recebimento.valor)}</div>
                  </div>
                </div>
                <div className="mt-2 font-sans">{ultimoResultado.detalhe}</div>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
