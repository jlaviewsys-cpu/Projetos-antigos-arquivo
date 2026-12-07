"use client";
// R04 — Cadastro de diversas jornadas de trabalho: comercial 8x5, plantão 12x36, noturno,
// etc. O espelho de ponto (R05) passa a mostrar a jornada estabelecida do empregado. Cada
// jornada é validada no código (validarJornada em motor.ts) — horário de saída precisa ser
// depois do de entrada, carga horária > 0.
import { useEffect, useState } from "react";
import { AlertCircle, Clock } from "lucide-react";
import type { DiaSemana, JornadaTrabalho } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const DIAS: DiaSemana[] = ["SEG", "TER", "QUA", "QUI", "SEX", "SAB", "DOM"];

interface EmpregadoComJornada { id: string; matricula: string; nome: string; jornada: JornadaTrabalho | null }

export default function JornadasPage() {
  const [jornadas, setJornadas] = useState<JornadaTrabalho[]>([]);
  const [empregados, setEmpregados] = useState<EmpregadoComJornada[]>([]);

  const [formJornada, setFormJornada] = useState({ nome: "", diasSemana: [] as DiaSemana[], horarioEntrada: "", horarioSaida: "", cargaHorariaSemanal: "" });
  const [enviandoJornada, setEnviandoJornada] = useState(false);
  const [erroJornada, setErroJornada] = useState<string>();

  const [formAtribuir, setFormAtribuir] = useState({ empregadoId: "", jornadaId: "" });
  const [enviandoAtribuir, setEnviandoAtribuir] = useState(false);
  const [erroAtribuir, setErroAtribuir] = useState<string>();

  async function carregarTudo() {
    try {
      const [rJ, rE] = await Promise.all([
        fetch("/api/jornadas").then((r) => r.json()),
        fetch("/api/jornadas/empregados").then((r) => r.json()),
      ]);
      if (rJ.ok) setJornadas(rJ.data);
      if (rE.ok) setEmpregados(rE.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  function alternarDia(dia: DiaSemana) {
    setFormJornada((atual) => ({
      ...atual,
      diasSemana: atual.diasSemana.includes(dia) ? atual.diasSemana.filter((d) => d !== dia) : [...atual.diasSemana, dia],
    }));
  }

  async function criarJornada() {
    setErroJornada(undefined);
    setEnviandoJornada(true);
    try {
      const r = await fetch("/api/jornadas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formJornada, cargaHorariaSemanal: Number(formJornada.cargaHorariaSemanal.replace(",", ".")) }),
      });
      const j = await r.json();
      if (!j.ok) setErroJornada(j.error?.mensagem);
      else {
        setFormJornada({ nome: "", diasSemana: [], horarioEntrada: "", horarioSaida: "", cargaHorariaSemanal: "" });
        await carregarTudo();
      }
    } catch {
      setErroJornada("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoJornada(false); }
  }

  async function atribuirJornada() {
    setErroAtribuir(undefined);
    setEnviandoAtribuir(true);
    try {
      const r = await fetch("/api/jornadas/atribuir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formAtribuir),
      });
      const j = await r.json();
      if (!j.ok) setErroAtribuir(j.error?.mensagem);
      else {
        setFormAtribuir({ empregadoId: "", jornadaId: "" });
        await carregarTudo();
      }
    } catch {
      setErroAtribuir("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoAtribuir(false); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
          <Clock className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo · R04</p>
          <h1 className="text-2xl font-semibold tracking-tight">Jornadas de trabalho</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Cadastre quantas jornadas o órgão precisar (comercial, plantão 12x36, noturno...) e
            atribua a cada empregado — o espelho de ponto passa a refletir a jornada estabelecida.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Empregados e jornadas atribuídas</CardTitle>
        </CardHeader>
        <CardContent>
          {empregados.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum empregado cadastrado ainda.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Empregado</TableHead>
                  <TableHead>Jornada</TableHead>
                  <TableHead>Dias</TableHead>
                  <TableHead>Horário</TableHead>
                  <TableHead className="text-right">Carga semanal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {empregados.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{e.nome} <span className="text-xs text-muted-foreground">({e.matricula})</span></TableCell>
                    <TableCell className="text-xs">{e.jornada ? e.jornada.nome : <span className="text-muted-foreground">Sem jornada atribuída</span>}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{e.jornada?.diasSemana.join(", ") ?? "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{e.jornada ? `${e.jornada.horarioEntrada}–${e.jornada.horarioSaida}` : "—"}</TableCell>
                    <TableCell className="text-right font-mono">{e.jornada ? `${e.jornada.cargaHorariaSemanal}h` : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Atribuir jornada a um empregado</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Empregado</Label>
              <Select value={formAtribuir.empregadoId} onValueChange={(v) => setFormAtribuir({ ...formAtribuir, empregadoId: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {empregados.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome} ({e.matricula})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Jornada</Label>
              <Select value={formAtribuir.jornadaId} onValueChange={(v) => setFormAtribuir({ ...formAtribuir, jornadaId: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {jornadas.map((j) => <SelectItem key={j.id} value={j.id}>{j.nome}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={atribuirJornada} disabled={enviandoAtribuir || !formAtribuir.empregadoId || !formAtribuir.jornadaId}>
            {enviandoAtribuir ? "Atribuindo..." : "Atribuir"}
          </Button>
          {jornadas.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma jornada cadastrada ainda — cadastre uma abaixo.</p>}
          {erroAtribuir && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao atribuir</AlertTitle>
              <AlertDescription>{erroAtribuir}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cadastrar jornada</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <Label>Nome</Label>
              <Input placeholder="Ex.: Comercial 8x5" value={formJornada.nome} onChange={(e) => setFormJornada({ ...formJornada, nome: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Entrada</Label>
              <Input placeholder="08:00" value={formJornada.horarioEntrada} onChange={(e) => setFormJornada({ ...formJornada, horarioEntrada: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Saída</Label>
              <Input placeholder="17:00" value={formJornada.horarioSaida} onChange={(e) => setFormJornada({ ...formJornada, horarioSaida: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Carga horária semanal</Label>
              <Input placeholder="40" value={formJornada.cargaHorariaSemanal} onChange={(e) => setFormJornada({ ...formJornada, cargaHorariaSemanal: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Dias da semana</Label>
            <div className="flex flex-wrap gap-2">
              {DIAS.map((d) => (
                <Badge
                  key={d}
                  variant="outline"
                  className={formJornada.diasSemana.includes(d) ? "cursor-pointer bg-chart-1/15 text-chart-1 border-chart-1/30" : "cursor-pointer"}
                  onClick={() => alternarDia(d)}
                >
                  {d}
                </Badge>
              ))}
            </div>
          </div>
          <Button
            onClick={criarJornada}
            disabled={enviandoJornada || !formJornada.nome || formJornada.diasSemana.length === 0 || !formJornada.horarioEntrada || !formJornada.horarioSaida || !formJornada.cargaHorariaSemanal}
          >
            {enviandoJornada ? "Gravando..." : "Cadastrar"}
          </Button>
          {erroJornada && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao cadastrar</AlertTitle>
              <AlertDescription>{erroJornada}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
