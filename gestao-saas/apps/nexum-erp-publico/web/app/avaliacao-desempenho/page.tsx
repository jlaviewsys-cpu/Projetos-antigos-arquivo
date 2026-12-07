"use client";
// R10 — Avaliação de desempenho do empregado (genérica, diferente do R46/DISC): a nota final
// é uma média ponderada calculada a partir dos critérios e pesos informados na hora (motor.ts).
import { useEffect, useState } from "react";
import { AlertCircle, ClipboardCheck, Plus, Trash2 } from "lucide-react";
import type { AvaliacaoDesempenho, EmpregadoResumo } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface CriterioForm { nome: string; nota: string; peso: string }
const CRITERIO_VAZIO: CriterioForm = { nome: "", nota: "", peso: "1" };
const dataBr = (v: string) => new Date(v).toLocaleDateString("pt-BR");

export default function AvaliacaoDesempenhoPage() {
  const [avaliacoes, setAvaliacoes] = useState<AvaliacaoDesempenho[]>([]);
  const [empregados, setEmpregados] = useState<EmpregadoResumo[]>([]);

  const [empregadoId, setEmpregadoId] = useState("");
  const [avaliadorNome, setAvaliadorNome] = useState("");
  const [periodo, setPeriodo] = useState("");
  const [criterios, setCriterios] = useState<CriterioForm[]>([{ ...CRITERIO_VAZIO }]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();

  async function carregarTudo() {
    try {
      const [rA, rE] = await Promise.all([
        fetch("/api/avaliacao").then((r) => r.json()),
        fetch("/api/autoatendimento/empregados").then((r) => r.json()),
      ]);
      if (rA.ok) setAvaliacoes(rA.data);
      if (rE.ok) setEmpregados(rE.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  function atualizarCriterio(idx: number, campo: keyof CriterioForm, valor: string) {
    setCriterios((atual) => atual.map((c, i) => (i === idx ? { ...c, [campo]: valor } : c)));
  }
  function adicionarCriterio() {
    setCriterios((atual) => [...atual, { ...CRITERIO_VAZIO }]);
  }
  function removerCriterio(idx: number) {
    setCriterios((atual) => (atual.length === 1 ? atual : atual.filter((_, i) => i !== idx)));
  }

  async function enviar() {
    setErro(undefined);
    setEnviando(true);
    try {
      const r = await fetch("/api/avaliacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empregadoId,
          avaliadorNome,
          periodo,
          criterios: criterios
            .filter((c) => c.nome.trim())
            .map((c) => ({ nome: c.nome.trim(), nota: Number(c.nota.replace(",", ".")), peso: Number(c.peso.replace(",", ".")) })),
        }),
      });
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else {
        setEmpregadoId("");
        setAvaliadorNome("");
        setPeriodo("");
        setCriterios([{ ...CRITERIO_VAZIO }]);
        await carregarTudo();
      }
    } catch {
      setErro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviando(false); }
  }

  const podeEnviar = empregadoId && avaliadorNome.trim() && periodo.trim() && criterios.some((c) => c.nome.trim() && c.nota && c.peso);

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
          <ClipboardCheck className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo · R10</p>
          <h1 className="text-2xl font-semibold tracking-tight">Avaliação de desempenho</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Defina critérios e pesos para o período — a nota final é a média ponderada calculada a partir do que for informado.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Avaliações registradas</CardTitle>
        </CardHeader>
        <CardContent>
          {avaliacoes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma avaliação ainda — registre uma abaixo.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Empregado</TableHead>
                  <TableHead>Período</TableHead>
                  <TableHead>Avaliador</TableHead>
                  <TableHead>Critérios</TableHead>
                  <TableHead className="text-right">Nota final</TableHead>
                  <TableHead>Registrada em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {avaliacoes.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{a.empregado.nome} ({a.empregado.matricula})</TableCell>
                    <TableCell>{a.periodo}</TableCell>
                    <TableCell>{a.avaliadorNome}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {a.criterios.map((c) => `${c.nome} (${c.nota}×${c.peso})`).join(", ")}
                    </TableCell>
                    <TableCell className="text-right font-mono font-medium">{a.notaFinal.toFixed(2)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{dataBr(a.criadoEm)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Registrar avaliação</CardTitle>
          <CardDescription>Informe ao menos 1 critério — nota de 0 a 10 e peso maior que zero.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Empregado</Label>
              <Select value={empregadoId} onValueChange={setEmpregadoId}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {empregados.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome} ({e.matricula})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Avaliador</Label>
              <Input placeholder="Ex.: Gestor imediato" value={avaliadorNome} onChange={(e) => setAvaliadorNome(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Período</Label>
              <Input placeholder="Ex.: 2026-S1" value={periodo} onChange={(e) => setPeriodo(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Critérios</Label>
            {criterios.map((c, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <Input className="flex-1" placeholder={`Critério ${idx + 1} (ex.: Pontualidade)`} value={c.nome} onChange={(e) => atualizarCriterio(idx, "nome", e.target.value)} />
                <Input className="w-24" placeholder="Nota 0-10" value={c.nota} onChange={(e) => atualizarCriterio(idx, "nota", e.target.value)} />
                <Input className="w-20" placeholder="Peso" value={c.peso} onChange={(e) => atualizarCriterio(idx, "peso", e.target.value)} />
                <Button type="button" size="icon" variant="ghost" disabled={criterios.length === 1} onClick={() => removerCriterio(idx)} aria-label="Remover critério">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <Button type="button" size="sm" variant="outline" onClick={adicionarCriterio}>
              <Plus className="h-4 w-4" /> Adicionar critério
            </Button>
          </div>

          <Button onClick={enviar} disabled={enviando || !podeEnviar}>
            {enviando ? "Gravando..." : "Registrar avaliação"}
          </Button>
          {erro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao registrar</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
