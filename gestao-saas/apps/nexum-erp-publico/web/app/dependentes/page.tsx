"use client";
// R13 — Cadastro de dependente do empregado (IRRF/benefícios).
import { useEffect, useState } from "react";
import { AlertCircle, Users2 } from "lucide-react";
import type { Dependente, EmpregadoResumo, ParentescoDependente } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const ROTULO_PARENTESCO: Record<ParentescoDependente, string> = { FILHO: "Filho(a)", CONJUGE: "Cônjuge", ENTEADO: "Enteado(a)", OUTRO: "Outro" };
const dataBr = (v: string) => new Date(v + "T00:00:00").toLocaleDateString("pt-BR");

function calcularIdadeExibicao(dataNascimento: string): number {
  const nascimento = new Date(dataNascimento + "T00:00:00");
  const hoje = new Date();
  let idade = hoje.getFullYear() - nascimento.getFullYear();
  const aindaNaoFezAniversario = hoje.getMonth() < nascimento.getMonth() || (hoje.getMonth() === nascimento.getMonth() && hoje.getDate() < nascimento.getDate());
  if (aindaNaoFezAniversario) idade -= 1;
  return idade;
}

export default function DependentesPage() {
  const [dependentes, setDependentes] = useState<Dependente[]>([]);
  const [empregados, setEmpregados] = useState<EmpregadoResumo[]>([]);

  const [empregadoId, setEmpregadoId] = useState("");
  const [nome, setNome] = useState("");
  const [dataNascimento, setDataNascimento] = useState("");
  const [parentesco, setParentesco] = useState<ParentescoDependente | "">("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();

  async function carregarTudo() {
    try {
      const [rD, rE] = await Promise.all([
        fetch("/api/dependente").then((r) => r.json()),
        fetch("/api/autoatendimento/empregados").then((r) => r.json()),
      ]);
      if (rD.ok) setDependentes(rD.data);
      if (rE.ok) setEmpregados(rE.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  async function cadastrar() {
    if (!parentesco) return;
    setErro(undefined);
    setEnviando(true);
    try {
      const r = await fetch("/api/dependente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empregadoId, nome, dataNascimento, parentesco }),
      });
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else {
        setEmpregadoId("");
        setNome("");
        setDataNascimento("");
        setParentesco("");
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
          <Users2 className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo · R13</p>
          <h1 className="text-2xl font-semibold tracking-tight">Dependentes</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Cadastro de dependentes do empregado, para fins de IRRF e benefícios.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Dependentes cadastrados</CardTitle>
        </CardHeader>
        <CardContent>
          {dependentes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum dependente ainda — cadastre um abaixo.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Empregado</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Parentesco</TableHead>
                  <TableHead>Nascimento</TableHead>
                  <TableHead className="text-right">Idade</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {dependentes.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell>{d.empregado.nome} ({d.empregado.matricula})</TableCell>
                    <TableCell>{d.nome}</TableCell>
                    <TableCell><Badge variant="secondary">{ROTULO_PARENTESCO[d.parentesco]}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground">{dataBr(d.dataNascimento)}</TableCell>
                    <TableCell className="text-right font-mono">{calcularIdadeExibicao(d.dataNascimento)} anos</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cadastrar dependente</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Empregado</Label>
              <Select value={empregadoId} onValueChange={setEmpregadoId}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {empregados.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome} ({e.matricula})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <Label>Nome do dependente</Label>
              <Input placeholder="Ex.: Ana Silva" value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Parentesco</Label>
              <Select value={parentesco} onValueChange={(v) => setParentesco(v as ParentescoDependente)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(ROTULO_PARENTESCO) as ParentescoDependente[]).map((p) => <SelectItem key={p} value={p}>{ROTULO_PARENTESCO[p]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Data de nascimento</Label>
              <Input type="date" value={dataNascimento} onChange={(e) => setDataNascimento(e.target.value)} />
            </div>
          </div>
          <Button onClick={cadastrar} disabled={enviando || !empregadoId || !nome || !parentesco || !dataNascimento}>
            {enviando ? "Gravando..." : "Cadastrar"}
          </Button>
          {erro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao cadastrar</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
