"use client";
// R44 — Recrutamento e seleção (escopo ampliado, R43+): fluxo vaga → inscrição → triagem →
// seleção → admissão. Máquina de estados da candidatura no código (avaliarTransicaoCandidatura
// em motor.ts), mesmo padrão do R43: transições fora de ordem são bloqueadas, e decisões
// negativas (reprovar/não selecionar) exigem motivo.
import { useEffect, useState } from "react";
import { AlertCircle, Briefcase, CheckCircle2, ThumbsDown, ThumbsUp, UserPlus, Users } from "lucide-react";
import type { Candidatura, StatusCandidatura, Vaga } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const ROTULO_STATUS: Record<StatusCandidatura, { texto: string; className: string }> = {
  INSCRITO: { texto: "Inscrito", className: "bg-muted text-muted-foreground border-border" },
  APROVADO_TRIAGEM: { texto: "Aprovado na triagem", className: "bg-chart-4/15 text-chart-4 border-chart-4/30" },
  REPROVADO_TRIAGEM: { texto: "Reprovado na triagem", className: "bg-destructive/15 text-destructive border-destructive/30" },
  SELECIONADO: { texto: "Selecionado", className: "bg-chart-2/15 text-chart-2 border-chart-2/30" },
  NAO_SELECIONADO: { texto: "Não selecionado", className: "bg-destructive/15 text-destructive border-destructive/30" },
  ADMITIDO: { texto: "Admitido", className: "bg-chart-1/15 text-chart-1 border-chart-1/30" },
};

const PROXIMOS_PASSOS: Record<StatusCandidatura, { statusNovo: StatusCandidatura; texto: string; negativo?: boolean }[]> = {
  INSCRITO: [
    { statusNovo: "APROVADO_TRIAGEM", texto: "Aprovar triagem" },
    { statusNovo: "REPROVADO_TRIAGEM", texto: "Reprovar triagem", negativo: true },
  ],
  APROVADO_TRIAGEM: [
    { statusNovo: "SELECIONADO", texto: "Selecionar" },
    { statusNovo: "NAO_SELECIONADO", texto: "Não selecionar", negativo: true },
  ],
  SELECIONADO: [{ statusNovo: "ADMITIDO", texto: "Admitir" }],
  REPROVADO_TRIAGEM: [],
  NAO_SELECIONADO: [],
  ADMITIDO: [],
};

export default function RecrutamentoPage() {
  const [vagas, setVagas] = useState<Vaga[]>([]);
  const [candidaturas, setCandidaturas] = useState<Candidatura[]>([]);

  const [formVaga, setFormVaga] = useState({ titulo: "", requisitos: "", atribuicoes: "", numeroVagas: "1" });
  const [enviandoVaga, setEnviandoVaga] = useState(false);
  const [erroVaga, setErroVaga] = useState<string>();

  const [formCandidatura, setFormCandidatura] = useState({ vagaId: "", nomeCandidato: "", contato: "" });
  const [enviandoCandidatura, setEnviandoCandidatura] = useState(false);
  const [erroCandidatura, setErroCandidatura] = useState<string>();

  const [decidindoId, setDecidindoId] = useState<string>();
  const [motivoDecisao, setMotivoDecisao] = useState("");
  const [erroDecisao, setErroDecisao] = useState<string>();
  const [processando, setProcessando] = useState(false);

  async function carregarVagas() {
    try {
      const r = await fetch("/api/recrutamento/vagas");
      const j = await r.json();
      if (j.ok) setVagas(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  async function carregarCandidaturas() {
    try {
      const r = await fetch("/api/recrutamento/candidaturas");
      const j = await r.json();
      if (j.ok) setCandidaturas(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarVagas(); carregarCandidaturas(); }, []);

  async function criarVaga() {
    setErroVaga(undefined);
    setEnviandoVaga(true);
    try {
      const r = await fetch("/api/recrutamento/vagas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formVaga),
      });
      const j = await r.json();
      if (!j.ok) setErroVaga(j.error?.mensagem);
      else {
        setFormVaga({ titulo: "", requisitos: "", atribuicoes: "", numeroVagas: "1" });
        await carregarVagas();
      }
    } catch {
      setErroVaga("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoVaga(false); }
  }

  async function encerrarVaga(id: string) {
    try {
      await fetch(`/api/recrutamento/vagas/${id}/encerrar`, { method: "POST" });
      await carregarVagas();
    } catch { /* API fora do ar */ }
  }

  async function inscreverCandidato() {
    setErroCandidatura(undefined);
    setEnviandoCandidatura(true);
    try {
      const r = await fetch("/api/recrutamento/candidaturas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formCandidatura),
      });
      const j = await r.json();
      if (!j.ok) setErroCandidatura(j.error?.mensagem);
      else {
        setFormCandidatura({ vagaId: "", nomeCandidato: "", contato: "" });
        await carregarCandidaturas();
      }
    } catch {
      setErroCandidatura("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoCandidatura(false); }
  }

  function abrirDecisao(id: string) {
    setDecidindoId(id);
    setMotivoDecisao("");
    setErroDecisao(undefined);
  }

  async function decidir(candidaturaId: string, statusNovo: StatusCandidatura) {
    setErroDecisao(undefined);
    setProcessando(true);
    try {
      const r = await fetch(`/api/recrutamento/candidaturas/${candidaturaId}/decidir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusNovo, motivo: motivoDecisao || undefined }),
      });
      const j = await r.json();
      if (!j.ok) setErroDecisao(j.error?.mensagem);
      else {
        setDecidindoId(undefined);
        await carregarCandidaturas();
      }
    } catch {
      setErroDecisao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setProcessando(false); }
  }

  const vagasAbertas = vagas.filter((v) => v.status === "ABERTA").length;
  const emAndamento = candidaturas.filter((c) => !["ADMITIDO", "REPROVADO_TRIAGEM", "NAO_SELECIONADO"].includes(c.status)).length;
  const admitidos = candidaturas.filter((c) => c.status === "ADMITIDO").length;

  const kpis = [
    { label: "Vagas abertas", valor: String(vagasAbertas), icon: Briefcase },
    { label: "Candidaturas em andamento", valor: String(emAndamento), icon: Users },
    { label: "Admitidos", valor: String(admitidos), icon: CheckCircle2 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
          <Briefcase className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Escopo ampliado · R44</p>
          <h1 className="text-2xl font-semibold tracking-tight">Recrutamento e seleção</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Vaga → inscrição → triagem → seleção → admissão. Transições fora de ordem são bloqueadas;
            reprovar ou não selecionar exige motivo.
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

      {/* Vagas */}
      <Card>
        <CardHeader>
          <CardTitle>Vagas</CardTitle>
        </CardHeader>
        <CardContent>
          {vagas.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma vaga ainda — use <strong className="text-foreground">Abrir vaga</strong> mais abaixo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Título</TableHead>
                  <TableHead>Requisitos</TableHead>
                  <TableHead>Atribuições</TableHead>
                  <TableHead className="text-right">Vagas</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {vagas.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell>{v.titulo}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">{v.requisitos}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">{v.atribuicoes}</TableCell>
                    <TableCell className="text-right font-mono">{v.numeroVagas}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={v.status === "ABERTA" ? "bg-chart-2/15 text-chart-2 border-chart-2/30" : "bg-muted text-muted-foreground border-border"}>
                        {v.status === "ABERTA" ? "Aberta" : "Encerrada"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {v.status === "ABERTA" && <Button size="sm" variant="outline" onClick={() => encerrarVaga(v.id)}>Encerrar</Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Candidaturas */}
      <Card>
        <CardHeader>
          <CardTitle>Candidaturas</CardTitle>
          <CardDescription>Clique em Decidir para avançar a etapa (triagem, seleção, admissão).</CardDescription>
        </CardHeader>
        <CardContent>
          {candidaturas.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma candidatura ainda — use <strong className="text-foreground">Inscrever candidato</strong> mais abaixo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Candidato</TableHead>
                  <TableHead>Vaga</TableHead>
                  <TableHead>Contato</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {candidaturas.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{c.nomeCandidato}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{c.vaga.titulo}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{c.contato}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={ROTULO_STATUS[c.status].className}>{ROTULO_STATUS[c.status].texto}</Badge>
                      {c.motivoDecisao && <p className="mt-1 text-[11px] text-muted-foreground">{c.motivoDecisao}</p>}
                    </TableCell>
                    <TableCell>
                      {PROXIMOS_PASSOS[c.status].length > 0 && (
                        <Button size="sm" variant="outline" onClick={() => abrirDecisao(c.id)}>Decidir</Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {decidindoId && (
            <div className="mt-4 space-y-3 rounded-lg border p-4">
              <h3 className="text-sm font-medium">Decidir candidatura</h3>
              <div className="space-y-1.5">
                <Label>Motivo (obrigatório para decisões negativas)</Label>
                <Input placeholder="Motivo da decisão" value={motivoDecisao} onChange={(e) => setMotivoDecisao(e.target.value)} />
              </div>
              <div className="flex flex-wrap gap-2">
                {PROXIMOS_PASSOS[candidaturas.find((c) => c.id === decidindoId)?.status ?? "ADMITIDO"].map((passo) => (
                  <Button
                    key={passo.statusNovo}
                    size="sm"
                    variant={passo.negativo ? "outline" : "default"}
                    disabled={processando}
                    onClick={() => decidir(decidindoId, passo.statusNovo)}
                  >
                    {passo.negativo ? <ThumbsDown className="h-4 w-4" /> : <ThumbsUp className="h-4 w-4" />} {passo.texto}
                  </Button>
                ))}
                <Button size="sm" variant="ghost" disabled={processando} onClick={() => setDecidindoId(undefined)}>Cancelar</Button>
              </div>
              {erroDecisao && (
                <Alert variant="destructive">
                  <AlertCircle />
                  <AlertTitle>Decisão não permitida</AlertTitle>
                  <AlertDescription>{erroDecisao}</AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Abrir vaga */}
      <Card>
        <CardHeader>
          <CardTitle>Abrir vaga</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Título</Label>
              <Input placeholder="Ex.: Analista Contábil" value={formVaga.titulo} onChange={(e) => setFormVaga({ ...formVaga, titulo: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Número de vagas</Label>
              <Input placeholder="1" value={formVaga.numeroVagas} onChange={(e) => setFormVaga({ ...formVaga, numeroVagas: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Requisitos</Label>
              <Input placeholder="Ex.: CRC ativo, 3 anos de experiência" value={formVaga.requisitos} onChange={(e) => setFormVaga({ ...formVaga, requisitos: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Atribuições</Label>
              <Input placeholder="Ex.: Conciliação bancária, fechamento contábil" value={formVaga.atribuicoes} onChange={(e) => setFormVaga({ ...formVaga, atribuicoes: e.target.value })} />
            </div>
          </div>
          <Button
            onClick={criarVaga}
            disabled={enviandoVaga || !formVaga.titulo || !formVaga.requisitos || !formVaga.atribuicoes || !formVaga.numeroVagas}
          >
            {enviandoVaga ? "Gravando..." : "Abrir vaga"}
          </Button>
          {erroVaga && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao abrir vaga</AlertTitle>
              <AlertDescription>{erroVaga}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Inscrever candidato */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Inscrever candidato</CardTitle>
              <CardDescription>Só é possível inscrever em vagas ABERTAS.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Vaga</Label>
              <Select value={formCandidatura.vagaId} onValueChange={(v) => setFormCandidatura({ ...formCandidatura, vagaId: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {vagas.filter((v) => v.status === "ABERTA").map((v) => <SelectItem key={v.id} value={v.id}>{v.titulo}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Nome do candidato</Label>
              <Input placeholder="Nome completo" value={formCandidatura.nomeCandidato} onChange={(e) => setFormCandidatura({ ...formCandidatura, nomeCandidato: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Contato</Label>
              <Input placeholder="E-mail ou telefone" value={formCandidatura.contato} onChange={(e) => setFormCandidatura({ ...formCandidatura, contato: e.target.value })} />
            </div>
          </div>
          <Button
            onClick={inscreverCandidato}
            disabled={enviandoCandidatura || !formCandidatura.vagaId || !formCandidatura.nomeCandidato || !formCandidatura.contato}
          >
            {enviandoCandidatura ? "Inscrevendo..." : "Inscrever"}
          </Button>
          {vagas.filter((v) => v.status === "ABERTA").length === 0 && (
            <p className="text-xs text-muted-foreground">Nenhuma vaga aberta no momento.</p>
          )}
          {erroCandidatura && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao inscrever</AlertTitle>
              <AlertDescription>{erroCandidatura}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
