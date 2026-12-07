"use client";
// R47 — Tipos específicos de benefício (escopo ampliado, R43+): auxílio creche, assistência
// médica, gestão de estagiários e SST (segurança e medicina do trabalho). Uma só tela, tipo
// discriminado — cada tipo exige campos diferentes, validados no código (validarBeneficio em
// motor.ts). Status (ativo/encerrado/ainda não iniciado) calculado ao vivo pela vigência.
import { useEffect, useState } from "react";
import { AlertCircle, HeartHandshake, XCircle } from "lucide-react";
import type { BeneficioEspecifico, EmpregadoResumo, TipoBeneficioEspecifico } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (v: string | null) => (v ? new Date(v + "T00:00:00").toLocaleDateString("pt-BR") : "—");

const ROTULO_TIPO: Record<TipoBeneficioEspecifico, string> = {
  AUXILIO_CRECHE: "Auxílio creche",
  ASSISTENCIA_MEDICA: "Assistência médica",
  ESTAGIO: "Estágio",
  SST: "SST (segurança e medicina do trabalho)",
};

const ROTULO_STATUS: Record<BeneficioEspecifico["status"], { texto: string; className: string }> = {
  AINDA_NAO_INICIADO: { texto: "Ainda não iniciado", className: "bg-muted text-muted-foreground border-border" },
  ATIVO: { texto: "Ativo", className: "bg-chart-2/15 text-chart-2 border-chart-2/30" },
  ENCERRADO: { texto: "Encerrado", className: "bg-destructive/15 text-destructive border-destructive/30" },
};

export default function BeneficiosPage() {
  const [empregados, setEmpregados] = useState<EmpregadoResumo[]>([]);
  const [beneficios, setBeneficios] = useState<BeneficioEspecifico[]>([]);

  const [form, setForm] = useState({
    empregadoId: "",
    tipo: "" as TipoBeneficioEspecifico | "",
    dataInicio: "",
    dataFim: "",
    valorMensal: "",
    instituicaoEnsino: "",
    supervisor: "",
    tipoExame: "",
  });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();

  const [encerrandoId, setEncerrandoId] = useState<string>();
  const [dataEncerramento, setDataEncerramento] = useState("");
  const [processando, setProcessando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string>();

  async function carregarTudo() {
    try {
      const [rEmp, rBen] = await Promise.all([
        fetch("/api/autoatendimento/empregados").then((r) => r.json()),
        fetch("/api/beneficios").then((r) => r.json()),
      ]);
      if (rEmp.ok) setEmpregados(rEmp.data);
      if (rBen.ok) setBeneficios(rBen.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  const exigeValor = form.tipo === "AUXILIO_CRECHE" || form.tipo === "ASSISTENCIA_MEDICA";
  const ehEstagio = form.tipo === "ESTAGIO";
  const ehSst = form.tipo === "SST";

  async function criarBeneficio() {
    if (!form.tipo) return;
    setErro(undefined);
    setEnviando(true);
    try {
      const detalhes: Record<string, unknown> = {};
      if (ehEstagio) {
        detalhes.instituicaoEnsino = form.instituicaoEnsino;
        if (form.supervisor) detalhes.supervisor = form.supervisor;
      }
      if (ehSst) detalhes.tipoExame = form.tipoExame;

      const r = await fetch("/api/beneficios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empregadoId: form.empregadoId,
          tipo: form.tipo,
          dataInicio: form.dataInicio,
          dataFim: form.dataFim || null,
          valorMensal: exigeValor ? Number(form.valorMensal.replace(",", ".")) : null,
          detalhes,
        }),
      });
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else {
        setForm({ empregadoId: "", tipo: "", dataInicio: "", dataFim: "", valorMensal: "", instituicaoEnsino: "", supervisor: "", tipoExame: "" });
        await carregarTudo();
      }
    } catch {
      setErro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviando(false); }
  }

  function abrirEncerramento(id: string) {
    setEncerrandoId(id);
    setDataEncerramento("");
    setErroAcao(undefined);
  }

  async function encerrar(id: string) {
    setErroAcao(undefined);
    setProcessando(true);
    try {
      const r = await fetch(`/api/beneficios/${id}/encerrar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataFim: dataEncerramento }),
      });
      const j = await r.json();
      if (!j.ok) setErroAcao(j.error?.mensagem);
      else {
        setEncerrandoId(undefined);
        await carregarTudo();
      }
    } catch {
      setErroAcao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setProcessando(false); }
  }

  const ativos = beneficios.filter((b) => b.status === "ATIVO").length;
  const encerrados = beneficios.filter((b) => b.status === "ENCERRADO").length;

  const kpis = [
    { label: "Benefícios cadastrados", valor: String(beneficios.length), icon: HeartHandshake },
    { label: "Ativos", valor: String(ativos), icon: HeartHandshake },
    { label: "Encerrados", valor: String(encerrados), icon: XCircle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-4/15 text-chart-4">
          <HeartHandshake className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Escopo ampliado · R47</p>
          <h1 className="text-2xl font-semibold tracking-tight">Tipos específicos de benefício</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Auxílio creche, assistência médica, estágio e SST — cada tipo exige campos diferentes.
            Status calculado ao vivo pela vigência (início/fim).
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
              </CardHeader>
            </Card>
          );
        })}
      </div>

      {/* Benefícios */}
      <Card>
        <CardHeader>
          <CardTitle>Benefícios</CardTitle>
        </CardHeader>
        <CardContent>
          {beneficios.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum benefício ainda — use <strong className="text-foreground">Cadastrar benefício</strong> mais abaixo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Empregado</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Vigência</TableHead>
                  <TableHead className="text-right">Valor mensal</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {beneficios.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell>{b.empregado.nome} <span className="text-xs text-muted-foreground">({b.empregado.matricula})</span></TableCell>
                    <TableCell className="text-xs">{ROTULO_TIPO[b.tipo]}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{dataBr(b.dataInicio)} — {dataBr(b.dataFim)}</TableCell>
                    <TableCell className="text-right font-mono">{b.valorMensal ? brl(b.valorMensal) : "—"}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={ROTULO_STATUS[b.status].className}>{ROTULO_STATUS[b.status].texto}</Badge>
                    </TableCell>
                    <TableCell>
                      {b.status !== "ENCERRADO" && (
                        <Button size="sm" variant="outline" onClick={() => abrirEncerramento(b.id)}>Encerrar</Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {encerrandoId && (
            <div className="mt-4 space-y-3 rounded-lg border p-4">
              <h3 className="text-sm font-medium">Encerrar benefício</h3>
              <div className="max-w-xs space-y-1.5">
                <Label>Data fim</Label>
                <Input type="date" value={dataEncerramento} onChange={(e) => setDataEncerramento(e.target.value)} />
              </div>
              <div className="flex gap-2">
                <Button size="sm" disabled={processando || !dataEncerramento} onClick={() => encerrar(encerrandoId)}>Confirmar</Button>
                <Button size="sm" variant="ghost" disabled={processando} onClick={() => setEncerrandoId(undefined)}>Cancelar</Button>
              </div>
              {erroAcao && (
                <Alert variant="destructive">
                  <AlertCircle />
                  <AlertTitle>Não foi possível encerrar</AlertTitle>
                  <AlertDescription>{erroAcao}</AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Cadastrar benefício */}
      <Card>
        <CardHeader>
          <CardTitle>Cadastrar benefício</CardTitle>
          <CardDescription>Os campos mudam conforme o tipo escolhido.</CardDescription>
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
              <Label>Tipo</Label>
              <Select value={form.tipo} onValueChange={(v) => setForm({ ...form, tipo: v as TipoBeneficioEspecifico })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(ROTULO_TIPO) as TipoBeneficioEspecifico[]).map((t) => <SelectItem key={t} value={t}>{ROTULO_TIPO[t]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Data de início</Label>
              <Input type="date" value={form.dataInicio} onChange={(e) => setForm({ ...form, dataInicio: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data fim (opcional)</Label>
              <Input type="date" value={form.dataFim} onChange={(e) => setForm({ ...form, dataFim: e.target.value })} />
            </div>
          </div>

          {exigeValor && (
            <div className="max-w-xs space-y-1.5">
              <Label>Valor mensal (R$)</Label>
              <Input placeholder="300,00" value={form.valorMensal} onChange={(e) => setForm({ ...form, valorMensal: e.target.value })} />
            </div>
          )}

          {ehEstagio && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Instituição de ensino</Label>
                <Input placeholder="Ex.: UFRJ" value={form.instituicaoEnsino} onChange={(e) => setForm({ ...form, instituicaoEnsino: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Supervisor (opcional)</Label>
                <Input placeholder="Nome do supervisor" value={form.supervisor} onChange={(e) => setForm({ ...form, supervisor: e.target.value })} />
              </div>
            </div>
          )}

          {ehSst && (
            <div className="max-w-xs space-y-1.5">
              <Label>Tipo de exame</Label>
              <Input placeholder="Ex.: admissional, periódico, demissional" value={form.tipoExame} onChange={(e) => setForm({ ...form, tipoExame: e.target.value })} />
            </div>
          )}

          <Button
            onClick={criarBeneficio}
            disabled={
              enviando ||
              !form.empregadoId ||
              !form.tipo ||
              !form.dataInicio ||
              (exigeValor && !form.valorMensal) ||
              (ehEstagio && !form.instituicaoEnsino) ||
              (ehSst && !form.tipoExame)
            }
          >
            {enviando ? "Gravando..." : "Cadastrar"}
          </Button>
          {empregados.length === 0 && (
            <p className="text-xs text-muted-foreground">Nenhum empregado cadastrado ainda — cadastre um em <strong className="text-foreground">Folha de pagamento</strong> primeiro.</p>
          )}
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
