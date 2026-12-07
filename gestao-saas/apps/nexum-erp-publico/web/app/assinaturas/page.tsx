"use client";
// R06 — Assinatura eletrônica do espelho de ponto: empregado e chefia assinam o espelho de
// uma competência. É assinatura eletrônica simples (nome + carimbo de data/hora + audit_log),
// não certificado ICP-Brasil — o edital pede "assinatura eletrônica do sistema". Cada papel só
// assina uma vez por competência (avaliarAssinatura em motor.ts).
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, FileSignature } from "lucide-react";
import type { AssinaturaEspelhoPonto, EmpregadoResumo, PapelAssinatura } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function AssinaturasPage() {
  const [empregados, setEmpregados] = useState<EmpregadoResumo[]>([]);
  const [assinaturas, setAssinaturas] = useState<AssinaturaEspelhoPonto[]>([]);

  const [form, setForm] = useState({ empregadoId: "", competencia: "", papel: "" as PapelAssinatura | "", nomeAssinante: "" });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();

  async function carregarTudo() {
    try {
      const [rE, rA] = await Promise.all([
        fetch("/api/autoatendimento/empregados").then((r) => r.json()),
        fetch("/api/assinaturas").then((r) => r.json()),
      ]);
      if (rE.ok) setEmpregados(rE.data);
      if (rA.ok) setAssinaturas(rA.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  async function assinar() {
    if (!form.papel) return;
    setErro(undefined);
    setEnviando(true);
    try {
      const r = await fetch("/api/assinaturas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else {
        setForm({ ...form, nomeAssinante: "" });
        await carregarTudo();
      }
    } catch {
      setErro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviando(false); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-4/15 text-chart-4">
          <FileSignature className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo · R06</p>
          <h1 className="text-2xl font-semibold tracking-tight">Assinatura eletrônica do espelho de ponto</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Empregado e chefia assinam eletronicamente o espelho de ponto de uma competência —
            cada papel só assina uma vez.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Assinaturas registradas</CardTitle>
        </CardHeader>
        <CardContent>
          {assinaturas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma assinatura ainda — use o formulário abaixo.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Empregado</TableHead>
                  <TableHead>Competência</TableHead>
                  <TableHead>Papel</TableHead>
                  <TableHead>Assinante</TableHead>
                  <TableHead>Assinado em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assinaturas.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{a.empregado.nome} <span className="text-xs text-muted-foreground">({a.empregado.matricula})</span></TableCell>
                    <TableCell className="font-mono text-xs">{a.competencia}</TableCell>
                    <TableCell><Badge variant="outline">{a.papel === "EMPREGADO" ? "Empregado" : "Chefia"}</Badge></TableCell>
                    <TableCell className="text-xs">{a.nomeAssinante}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(a.assinadoEm).toLocaleString("pt-BR")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Assinar espelho de ponto</CardTitle>
          <CardDescription>Competência no formato AAAA-MM.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Empregado</Label>
              <Select value={form.empregadoId} onValueChange={(v) => setForm({ ...form, empregadoId: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {empregados.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome} ({e.matricula})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Competência</Label>
              <Input placeholder="2026-07" value={form.competencia} onChange={(e) => setForm({ ...form, competencia: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Papel</Label>
              <Select value={form.papel} onValueChange={(v) => setForm({ ...form, papel: v as PapelAssinatura })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="EMPREGADO">Empregado</SelectItem>
                  <SelectItem value="CHEFIA">Chefia</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Nome do assinante</Label>
              <Input placeholder="Nome de quem assina" value={form.nomeAssinante} onChange={(e) => setForm({ ...form, nomeAssinante: e.target.value })} />
            </div>
          </div>
          <Button onClick={assinar} disabled={enviando || !form.empregadoId || !form.competencia || !form.papel || !form.nomeAssinante}>
            <CheckCircle2 className="h-4 w-4" /> {enviando ? "Assinando..." : "Assinar"}
          </Button>
          {erro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao assinar</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
