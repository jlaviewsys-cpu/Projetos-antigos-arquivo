"use client";
// R12 — Cadastro de beneficiário e envio de documento para reembolso.
import { useEffect, useRef, useState } from "react";
import { AlertCircle, HandCoins } from "lucide-react";
import type { Beneficiario, EmpregadoResumo, SolicitacaoReembolso, TipoBeneficiario } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const ROTULO_TIPO: Record<TipoBeneficiario, string> = { TITULAR: "Titular", DEPENDENTE: "Dependente" };
const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (v: string) => new Date(v).toLocaleDateString("pt-BR");

function lerComoBase64(arquivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result).split(",")[1] ?? "");
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsDataURL(arquivo);
  });
}

export default function BeneficiariosPage() {
  const [beneficiarios, setBeneficiarios] = useState<Beneficiario[]>([]);
  const [reembolsos, setReembolsos] = useState<SolicitacaoReembolso[]>([]);
  const [empregados, setEmpregados] = useState<EmpregadoResumo[]>([]);

  const [empregadoId, setEmpregadoId] = useState("");
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [tipo, setTipo] = useState<TipoBeneficiario | "">("");
  const [enviandoBeneficiario, setEnviandoBeneficiario] = useState(false);
  const [erroBeneficiario, setErroBeneficiario] = useState<string>();

  const [beneficiarioId, setBeneficiarioId] = useState("");
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const arquivo = useRef<HTMLInputElement>(null);
  const [enviandoReembolso, setEnviandoReembolso] = useState(false);
  const [erroReembolso, setErroReembolso] = useState<string>();

  async function carregarTudo() {
    try {
      const [rB, rR, rE] = await Promise.all([
        fetch("/api/beneficiario").then((r) => r.json()),
        fetch("/api/beneficiario/reembolsos").then((r) => r.json()),
        fetch("/api/autoatendimento/empregados").then((r) => r.json()),
      ]);
      if (rB.ok) setBeneficiarios(rB.data);
      if (rR.ok) setReembolsos(rR.data);
      if (rE.ok) setEmpregados(rE.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  async function cadastrarBeneficiario() {
    if (!tipo) return;
    setErroBeneficiario(undefined);
    setEnviandoBeneficiario(true);
    try {
      const r = await fetch("/api/beneficiario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empregadoId, nome, cpf, tipo }),
      });
      const j = await r.json();
      if (!j.ok) setErroBeneficiario(j.error?.mensagem);
      else {
        setEmpregadoId("");
        setNome("");
        setCpf("");
        setTipo("");
        await carregarTudo();
      }
    } catch {
      setErroBeneficiario("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoBeneficiario(false); }
  }

  async function enviarReembolso() {
    const f = arquivo.current?.files?.[0];
    if (!f) return setErroReembolso("Selecione o documento comprobatório.");
    setErroReembolso(undefined);
    setEnviandoReembolso(true);
    try {
      const documentoBase64 = await lerComoBase64(f);
      const r = await fetch("/api/beneficiario/reembolsos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          beneficiarioId,
          descricao,
          valor: Number(valor.replace(",", ".")),
          documentoNome: f.name,
          documentoTipo: f.type || "application/octet-stream",
          documentoBase64,
        }),
      });
      const j = await r.json();
      if (!j.ok) setErroReembolso(j.error?.mensagem);
      else {
        setBeneficiarioId("");
        setDescricao("");
        setValor("");
        if (arquivo.current) arquivo.current.value = "";
        await carregarTudo();
      }
    } catch {
      setErroReembolso("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoReembolso(false); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-5/15 text-chart-5">
          <HandCoins className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo · R12</p>
          <h1 className="text-2xl font-semibold tracking-tight">Beneficiários e reembolsos</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Cadastre beneficiários e envie solicitações de reembolso com documento comprobatório anexado.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Beneficiários cadastrados</CardTitle>
        </CardHeader>
        <CardContent>
          {beneficiarios.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum beneficiário ainda — cadastre um abaixo.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Empregado</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>CPF</TableHead>
                  <TableHead>Tipo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {beneficiarios.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell>{b.empregado.nome} ({b.empregado.matricula})</TableCell>
                    <TableCell>{b.nome}</TableCell>
                    <TableCell className="font-mono text-xs">{b.cpf}</TableCell>
                    <TableCell><Badge variant="secondary">{ROTULO_TIPO[b.tipo]}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Solicitações de reembolso</CardTitle>
        </CardHeader>
        <CardContent>
          {reembolsos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma solicitação ainda.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Beneficiário</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Documento</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Enviado em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reembolsos.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.beneficiario.nome}</TableCell>
                    <TableCell>{r.descricao}</TableCell>
                    <TableCell className="text-right font-mono">{brl(r.valor)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{r.documentoNome}</TableCell>
                    <TableCell><Badge variant="secondary">{r.status}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground">{dataBr(r.criadoEm)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Enviar solicitação de reembolso</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Beneficiário</Label>
              <Select value={beneficiarioId} onValueChange={setBeneficiarioId}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {beneficiarios.map((b) => <SelectItem key={b.id} value={b.id}>{b.nome} ({ROTULO_TIPO[b.tipo]})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Valor</Label>
              <Input placeholder="150,00" value={valor} onChange={(e) => setValor(e.target.value)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Descrição da despesa</Label>
              <Input placeholder="Ex.: Consulta médica" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Documento comprobatório</Label>
              <Input ref={arquivo} type="file" />
            </div>
          </div>
          <Button onClick={enviarReembolso} disabled={enviandoReembolso || !beneficiarioId || !descricao || !valor}>
            {enviandoReembolso ? "Enviando..." : "Enviar solicitação"}
          </Button>
          {erroReembolso && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao enviar</AlertTitle>
              <AlertDescription>{erroReembolso}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cadastrar beneficiário</CardTitle>
          <CardDescription>CPF validado pelo algoritmo padrão dos dígitos verificadores.</CardDescription>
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
            <div className="space-y-1.5">
              <Label>Nome do beneficiário</Label>
              <Input placeholder="Ex.: Ana Silva" value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>CPF</Label>
              <Input placeholder="000.000.000-00" value={cpf} onChange={(e) => setCpf(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as TipoBeneficiario)}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(ROTULO_TIPO) as TipoBeneficiario[]).map((t) => <SelectItem key={t} value={t}>{ROTULO_TIPO[t]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={cadastrarBeneficiario} disabled={enviandoBeneficiario || !empregadoId || !nome || !cpf || !tipo}>
            {enviandoBeneficiario ? "Gravando..." : "Cadastrar"}
          </Button>
          {erroBeneficiario && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao cadastrar</AlertTitle>
              <AlertDescription>{erroBeneficiario}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
