"use client";
// R45 — Carreira e mobilidade interna (escopo ampliado, R43+): planos de carreira (níveis em
// ordem, faixa salarial e tempo mínimo de permanência), progressão (elegibilidade calculada a
// partir do tempo real decorrido — avaliarElegibilidadeProgressao em motor.ts) e mobilidade
// (troca de setor, não mexe em nível/salário).
import { useEffect, useState } from "react";
import { AlertCircle, ArrowRightLeft, CheckCircle2, Clock, Plus, TrendingUp, Trash2 } from "lucide-react";
import type { EmpregadoResumo, PlanoCarreira, PosicaoCarreira } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function CarreiraPage() {
  const [planos, setPlanos] = useState<PlanoCarreira[]>([]);
  const [posicoes, setPosicoes] = useState<PosicaoCarreira[]>([]);
  const [empregados, setEmpregados] = useState<EmpregadoResumo[]>([]);

  const [formPlano, setFormPlano] = useState({ cargo: "" });
  const [niveis, setNiveis] = useState<Array<{ nome: string; salarioMinimo: string; salarioMaximo: string; tempoMinimoMeses: string }>>([
    { nome: "", salarioMinimo: "", salarioMaximo: "", tempoMinimoMeses: "" },
  ]);
  const [enviandoPlano, setEnviandoPlano] = useState(false);
  const [erroPlano, setErroPlano] = useState<string>();

  const [formPosicao, setFormPosicao] = useState({ empregadoId: "", planoId: "", setorAtual: "", dataInicioNivel: "" });
  const [enviandoPosicao, setEnviandoPosicao] = useState(false);
  const [erroPosicao, setErroPosicao] = useState<string>();

  const [mobilidadeParaId, setMobilidadeParaId] = useState<string>();
  const [formMobilidade, setFormMobilidade] = useState({ setorNovo: "", motivo: "" });
  const [processando, setProcessando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string>();

  async function carregarTudo() {
    try {
      const [rPlanos, rPosicoes, rEmpregados] = await Promise.all([
        fetch("/api/carreira/planos").then((r) => r.json()),
        fetch("/api/carreira/posicoes").then((r) => r.json()),
        fetch("/api/autoatendimento/empregados").then((r) => r.json()),
      ]);
      if (rPlanos.ok) setPlanos(rPlanos.data);
      if (rPosicoes.ok) setPosicoes(rPosicoes.data);
      if (rEmpregados.ok) setEmpregados(rEmpregados.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  function atualizarNivel(idx: number, campo: keyof (typeof niveis)[number], valor: string) {
    setNiveis((atual) => atual.map((n, i) => (i === idx ? { ...n, [campo]: valor } : n)));
  }
  function adicionarNivel() {
    setNiveis((atual) => [...atual, { nome: "", salarioMinimo: "", salarioMaximo: "", tempoMinimoMeses: "" }]);
  }
  function removerNivel(idx: number) {
    setNiveis((atual) => (atual.length === 1 ? atual : atual.filter((_, i) => i !== idx)));
  }

  async function criarPlano() {
    setErroPlano(undefined);
    setEnviandoPlano(true);
    try {
      const niveisValidos = niveis
        .filter((n) => n.nome.trim())
        .map((n) => ({ nome: n.nome.trim(), salarioMinimo: Number(n.salarioMinimo), salarioMaximo: Number(n.salarioMaximo), tempoMinimoMeses: Number(n.tempoMinimoMeses) }));
      const r = await fetch("/api/carreira/planos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cargo: formPlano.cargo, niveis: niveisValidos }),
      });
      const j = await r.json();
      if (!j.ok) setErroPlano(j.error?.mensagem);
      else {
        setFormPlano({ cargo: "" });
        setNiveis([{ nome: "", salarioMinimo: "", salarioMaximo: "", tempoMinimoMeses: "" }]);
        await carregarTudo();
      }
    } catch {
      setErroPlano("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoPlano(false); }
  }

  async function posicionarEmpregado() {
    setErroPosicao(undefined);
    setEnviandoPosicao(true);
    try {
      const r = await fetch("/api/carreira/posicoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formPosicao),
      });
      const j = await r.json();
      if (!j.ok) setErroPosicao(j.error?.mensagem);
      else {
        setFormPosicao({ empregadoId: "", planoId: "", setorAtual: "", dataInicioNivel: "" });
        await carregarTudo();
      }
    } catch {
      setErroPosicao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoPosicao(false); }
  }

  async function progredir(empregadoId: string) {
    setErroAcao(undefined);
    setProcessando(true);
    try {
      const r = await fetch(`/api/carreira/posicoes/${empregadoId}/progredir`, { method: "POST" });
      const j = await r.json();
      if (!j.ok) setErroAcao(j.error?.mensagem);
      else await carregarTudo();
    } catch {
      setErroAcao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setProcessando(false); }
  }

  function abrirMobilidade(empregadoId: string) {
    setMobilidadeParaId(empregadoId);
    setFormMobilidade({ setorNovo: "", motivo: "" });
    setErroAcao(undefined);
  }

  async function registrarMobilidade(empregadoId: string) {
    setErroAcao(undefined);
    setProcessando(true);
    try {
      const r = await fetch(`/api/carreira/posicoes/${empregadoId}/mobilidade`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formMobilidade),
      });
      const j = await r.json();
      if (!j.ok) setErroAcao(j.error?.mensagem);
      else {
        setMobilidadeParaId(undefined);
        await carregarTudo();
      }
    } catch {
      setErroAcao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setProcessando(false); }
  }

  const elegiveis = posicoes.filter((p) => p.elegivelProgressao).length;

  const kpis = [
    { label: "Planos de carreira", valor: String(planos.length), icon: TrendingUp },
    { label: "Empregados posicionados", valor: String(posicoes.length), icon: Clock },
    { label: "Elegíveis para progressão", valor: String(elegiveis), icon: CheckCircle2 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2">
          <TrendingUp className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Escopo ampliado · R45</p>
          <h1 className="text-2xl font-semibold tracking-tight">Carreira e mobilidade interna</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Progressão calculada a partir do tempo real no nível atual — muda o tempo mínimo do
            plano e o mesmo empregado fica elegível ou não. Mobilidade troca o setor sem mexer em
            nível/salário.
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

      {/* Posições */}
      <Card>
        <CardHeader>
          <CardTitle>Posições de carreira</CardTitle>
          <CardDescription>Elegibilidade recalculada a cada carregamento, a partir da data de hoje.</CardDescription>
        </CardHeader>
        <CardContent>
          {posicoes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum empregado posicionado ainda — use <strong className="text-foreground">Posicionar empregado</strong> mais abaixo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Empregado</TableHead>
                  <TableHead>Cargo / nível</TableHead>
                  <TableHead>Setor</TableHead>
                  <TableHead>Tempo no nível</TableHead>
                  <TableHead>Elegibilidade</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {posicoes.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{p.empregado.nome} <span className="text-xs text-muted-foreground">({p.empregado.matricula})</span></TableCell>
                    <TableCell className="text-xs">{p.plano.cargo} — {p.plano.niveis[p.nivelAtualIndex]?.nome}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{p.setorAtual}</TableCell>
                    <TableCell className="font-mono text-xs">{p.mesesNoNivel} meses</TableCell>
                    <TableCell className="text-xs">
                      <Badge variant="outline" className={p.elegivelProgressao ? "bg-chart-2/15 text-chart-2 border-chart-2/30" : "bg-muted text-muted-foreground border-border"}>
                        {p.elegivelProgressao ? "Elegível" : "Não elegível"}
                      </Badge>
                      <p className="mt-1 text-[11px] text-muted-foreground max-w-[220px]">{p.motivoElegibilidade}</p>
                    </TableCell>
                    <TableCell className="space-x-1.5">
                      {p.elegivelProgressao && (
                        <Button size="sm" variant="outline" disabled={processando} onClick={() => progredir(p.empregado.id)}>Progredir</Button>
                      )}
                      <Button size="sm" variant="outline" disabled={processando} onClick={() => abrirMobilidade(p.empregado.id)}>
                        <ArrowRightLeft className="h-4 w-4" /> Mover
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {mobilidadeParaId && (
            <div className="mt-4 space-y-3 rounded-lg border p-4">
              <h3 className="text-sm font-medium">Registrar mobilidade</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input placeholder="Novo setor" value={formMobilidade.setorNovo} onChange={(e) => setFormMobilidade({ ...formMobilidade, setorNovo: e.target.value })} />
                <Input placeholder="Motivo" value={formMobilidade.motivo} onChange={(e) => setFormMobilidade({ ...formMobilidade, motivo: e.target.value })} />
              </div>
              <div className="flex gap-2">
                <Button size="sm" disabled={processando || !formMobilidade.setorNovo || !formMobilidade.motivo} onClick={() => registrarMobilidade(mobilidadeParaId)}>
                  Confirmar
                </Button>
                <Button size="sm" variant="ghost" disabled={processando} onClick={() => setMobilidadeParaId(undefined)}>Cancelar</Button>
              </div>
              {erroAcao && (
                <Alert variant="destructive">
                  <AlertCircle />
                  <AlertTitle>Ação não permitida</AlertTitle>
                  <AlertDescription>{erroAcao}</AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Posicionar empregado */}
      <Card>
        <CardHeader>
          <CardTitle>Posicionar empregado</CardTitle>
          <CardDescription>Entra no nível 0 do plano escolhido.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Empregado</Label>
              <Select value={formPosicao.empregadoId} onValueChange={(v) => setFormPosicao({ ...formPosicao, empregadoId: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {empregados.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome} ({e.matricula})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Plano de carreira</Label>
              <Select value={formPosicao.planoId} onValueChange={(v) => setFormPosicao({ ...formPosicao, planoId: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {planos.map((p) => <SelectItem key={p.id} value={p.id}>{p.cargo}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Setor atual</Label>
              <Input placeholder="Ex.: Recursos Humanos" value={formPosicao.setorAtual} onChange={(e) => setFormPosicao({ ...formPosicao, setorAtual: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data de início no nível</Label>
              <Input type="date" value={formPosicao.dataInicioNivel} onChange={(e) => setFormPosicao({ ...formPosicao, dataInicioNivel: e.target.value })} />
            </div>
          </div>
          <Button
            onClick={posicionarEmpregado}
            disabled={enviandoPosicao || !formPosicao.empregadoId || !formPosicao.planoId || !formPosicao.setorAtual || !formPosicao.dataInicioNivel}
          >
            {enviandoPosicao ? "Gravando..." : "Posicionar"}
          </Button>
          {erroPosicao && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao posicionar</AlertTitle>
              <AlertDescription>{erroPosicao}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Cadastrar plano de carreira */}
      <Card>
        <CardHeader>
          <CardTitle>Cadastrar plano de carreira</CardTitle>
          <CardDescription>Níveis em ordem — cada um com faixa salarial e tempo mínimo de permanência (meses).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Cargo</Label>
            <Input placeholder="Ex.: Analista Contábil" value={formPlano.cargo} onChange={(e) => setFormPlano({ cargo: e.target.value })} />
          </div>

          <div className="space-y-2">
            <Label>Níveis</Label>
            <div className="space-y-2">
              {niveis.map((n, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_120px_120px_120px_auto] items-center">
                  <Input placeholder={`Nível ${idx + 1} — ex.: Analista I`} value={n.nome} onChange={(e) => atualizarNivel(idx, "nome", e.target.value)} />
                  <Input placeholder="Salário mín." value={n.salarioMinimo} onChange={(e) => atualizarNivel(idx, "salarioMinimo", e.target.value)} />
                  <Input placeholder="Salário máx." value={n.salarioMaximo} onChange={(e) => atualizarNivel(idx, "salarioMaximo", e.target.value)} />
                  <Input placeholder="Meses mín." value={n.tempoMinimoMeses} onChange={(e) => atualizarNivel(idx, "tempoMinimoMeses", e.target.value)} />
                  <Button type="button" size="icon" variant="ghost" disabled={niveis.length === 1} onClick={() => removerNivel(idx)} aria-label="Remover nível">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            <Button type="button" size="sm" variant="outline" onClick={adicionarNivel}>
              <Plus className="h-4 w-4" /> Adicionar nível
            </Button>
          </div>

          <Button onClick={criarPlano} disabled={enviandoPlano || !formPlano.cargo || !niveis.some((n) => n.nome.trim())}>
            {enviandoPlano ? "Gravando..." : "Cadastrar plano"}
          </Button>
          {erroPlano && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao cadastrar</AlertTitle>
              <AlertDescription>{erroPlano}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
