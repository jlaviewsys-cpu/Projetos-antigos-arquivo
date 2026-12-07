"use client";
// R09 — Cadastro de curso de capacitação: inscrição de empregados limitada pelo número de
// vagas (calculado a partir dos inscritos reais — avaliarInscricaoCurso em motor.ts).
import { useEffect, useState } from "react";
import { AlertCircle, GraduationCap } from "lucide-react";
import type { CursoCapacitacao, EmpregadoResumo, ModalidadeCurso } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const ROTULO_MODALIDADE: Record<ModalidadeCurso, string> = { PRESENCIAL: "Presencial", EAD: "EAD", SEMIPRESENCIAL: "Semipresencial" };
const dataBr = (v: string) => new Date(v + "T00:00:00").toLocaleDateString("pt-BR");

export default function CapacitacaoPage() {
  const [cursos, setCursos] = useState<CursoCapacitacao[]>([]);
  const [empregados, setEmpregados] = useState<EmpregadoResumo[]>([]);

  const [formCurso, setFormCurso] = useState({ nome: "", modalidade: "" as ModalidadeCurso | "", cargaHoraria: "", dataInicio: "", dataFim: "", vagas: "" });
  const [enviandoCurso, setEnviandoCurso] = useState(false);
  const [erroCurso, setErroCurso] = useState<string>();

  const [formInscricao, setFormInscricao] = useState({ cursoId: "", empregadoId: "" });
  const [enviandoInscricao, setEnviandoInscricao] = useState(false);
  const [erroInscricao, setErroInscricao] = useState<string>();

  async function carregarTudo() {
    try {
      const [rC, rE] = await Promise.all([
        fetch("/api/capacitacao/cursos").then((r) => r.json()),
        fetch("/api/autoatendimento/empregados").then((r) => r.json()),
      ]);
      if (rC.ok) setCursos(rC.data);
      if (rE.ok) setEmpregados(rE.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  async function criarCurso() {
    if (!formCurso.modalidade) return;
    setErroCurso(undefined);
    setEnviandoCurso(true);
    try {
      const r = await fetch("/api/capacitacao/cursos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formCurso, cargaHoraria: Number(formCurso.cargaHoraria.replace(",", ".")), vagas: Number(formCurso.vagas) }),
      });
      const j = await r.json();
      if (!j.ok) setErroCurso(j.error?.mensagem);
      else {
        setFormCurso({ nome: "", modalidade: "", cargaHoraria: "", dataInicio: "", dataFim: "", vagas: "" });
        await carregarTudo();
      }
    } catch {
      setErroCurso("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoCurso(false); }
  }

  async function inscrever() {
    setErroInscricao(undefined);
    setEnviandoInscricao(true);
    try {
      const r = await fetch("/api/capacitacao/inscricoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formInscricao),
      });
      const j = await r.json();
      if (!j.ok) setErroInscricao(j.error?.mensagem);
      else {
        setFormInscricao({ cursoId: "", empregadoId: "" });
        await carregarTudo();
      }
    } catch {
      setErroInscricao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoInscricao(false); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
          <GraduationCap className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo · R09</p>
          <h1 className="text-2xl font-semibold tracking-tight">Cursos de capacitação</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Cadastre cursos e inscreva empregados — a inscrição é bloqueada quando o curso lota.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cursos cadastrados</CardTitle>
        </CardHeader>
        <CardContent>
          {cursos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum curso ainda — cadastre um abaixo.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Modalidade</TableHead>
                  <TableHead className="text-right">Carga horária</TableHead>
                  <TableHead>Período</TableHead>
                  <TableHead className="text-right">Vagas</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cursos.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{c.nome}</TableCell>
                    <TableCell><Badge variant="secondary">{ROTULO_MODALIDADE[c.modalidade]}</Badge></TableCell>
                    <TableCell className="text-right font-mono">{c.cargaHoraria}h</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{dataBr(c.dataInicio)} – {dataBr(c.dataFim)}</TableCell>
                    <TableCell className="text-right font-mono">
                      <span className={c.inscritos >= c.vagas ? "text-destructive font-medium" : ""}>{c.inscritos}/{c.vagas}</span>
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
          <CardTitle>Inscrever empregado</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Curso</Label>
              <Select value={formInscricao.cursoId} onValueChange={(v) => setFormInscricao({ ...formInscricao, cursoId: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {cursos.map((c) => <SelectItem key={c.id} value={c.id}>{c.nome} ({c.inscritos}/{c.vagas})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Empregado</Label>
              <Select value={formInscricao.empregadoId} onValueChange={(v) => setFormInscricao({ ...formInscricao, empregadoId: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {empregados.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome} ({e.matricula})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={inscrever} disabled={enviandoInscricao || !formInscricao.cursoId || !formInscricao.empregadoId}>
            {enviandoInscricao ? "Inscrevendo..." : "Inscrever"}
          </Button>
          {erroInscricao && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao inscrever</AlertTitle>
              <AlertDescription>{erroInscricao}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cadastrar curso</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <Label>Nome</Label>
              <Input placeholder="Ex.: LGPD na prática" value={formCurso.nome} onChange={(e) => setFormCurso({ ...formCurso, nome: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Modalidade</Label>
              <Select value={formCurso.modalidade} onValueChange={(v) => setFormCurso({ ...formCurso, modalidade: v as ModalidadeCurso })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(ROTULO_MODALIDADE) as ModalidadeCurso[]).map((m) => <SelectItem key={m} value={m}>{ROTULO_MODALIDADE[m]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Carga horária</Label>
              <Input placeholder="20" value={formCurso.cargaHoraria} onChange={(e) => setFormCurso({ ...formCurso, cargaHoraria: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data de início</Label>
              <Input type="date" value={formCurso.dataInicio} onChange={(e) => setFormCurso({ ...formCurso, dataInicio: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data de fim</Label>
              <Input type="date" min={formCurso.dataInicio || undefined} value={formCurso.dataFim} onChange={(e) => setFormCurso({ ...formCurso, dataFim: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Vagas</Label>
              <Input placeholder="20" value={formCurso.vagas} onChange={(e) => setFormCurso({ ...formCurso, vagas: e.target.value })} />
            </div>
          </div>
          <Button
            onClick={criarCurso}
            disabled={enviandoCurso || !formCurso.nome || !formCurso.modalidade || !formCurso.cargaHoraria || !formCurso.dataInicio || !formCurso.dataFim || !formCurso.vagas}
          >
            {enviandoCurso ? "Gravando..." : "Cadastrar"}
          </Button>
          {erroCurso && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao cadastrar</AlertTitle>
              <AlertDescription>{erroCurso}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
