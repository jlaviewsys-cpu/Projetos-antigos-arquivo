"use client";
// R48 — Portal de autoatendimento (self-service) do colaborador/gestor (escopo ampliado,
// R43+): colaborador registra uma solicitação (férias, declaração de vínculo, alteração de
// dados, outro); um gestor decide. Regra central — segregação de funções: quem solicitou
// NUNCA pode decidir a própria solicitação (avaliarDecisao em motor.ts), e toda rejeição
// exige justificativa. Sem Auth ainda (R32/R33), então "quem sou eu" é escolhido na hora
// em cada ação — mesmo padrão de dado arbitrário das outras verticais (cláusula 5.5).
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, ThumbsDown, ThumbsUp, UserCheck, XCircle } from "lucide-react";
import type { EmpregadoResumo, SolicitacaoAutoatendimento, TipoSolicitacaoAutoatendimento } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const dataBr = (v: string) => (v ? new Date(v + "T00:00:00").toLocaleDateString("pt-BR") : "");

const ROTULO_TIPO: Record<TipoSolicitacaoAutoatendimento, string> = {
  FERIAS: "Férias",
  DECLARACAO_VINCULO: "Declaração de vínculo",
  ALTERACAO_DADOS: "Alteração de dados cadastrais",
  BENEFICIO: "Solicitação de benefício",
  OUTRO: "Outro",
};

const ROTULO_STATUS: Record<SolicitacaoAutoatendimento["status"], { texto: string; className: string }> = {
  PENDENTE: { texto: "Pendente", className: "bg-chart-4/15 text-chart-4 border-chart-4/30" },
  APROVADA: { texto: "Aprovada", className: "bg-chart-2/15 text-chart-2 border-chart-2/30" },
  REJEITADA: { texto: "Rejeitada", className: "bg-destructive/15 text-destructive border-destructive/30" },
};

export default function AutoatendimentoPage() {
  const [empregados, setEmpregados] = useState<EmpregadoResumo[]>([]);
  const [solicitacoes, setSolicitacoes] = useState<SolicitacaoAutoatendimento[]>([]);

  const [formSolicitacao, setFormSolicitacao] = useState({
    empregadoId: "",
    tipo: "" as TipoSolicitacaoAutoatendimento | "",
    descricao: "",
    feriasInicio: "",
    feriasTermino: "",
  });
  const [enviandoSolicitacao, setEnviandoSolicitacao] = useState(false);
  const [erroSolicitacao, setErroSolicitacao] = useState<string>();

  const ehFerias = formSolicitacao.tipo === "FERIAS";
  const feriasPeriodoValido = !ehFerias || (!!formSolicitacao.feriasInicio && !!formSolicitacao.feriasTermino && formSolicitacao.feriasTermino >= formSolicitacao.feriasInicio);
  const descricaoFinal = ehFerias
    ? `Férias de ${dataBr(formSolicitacao.feriasInicio)} a ${dataBr(formSolicitacao.feriasTermino)}`
    : formSolicitacao.descricao;

  const [decidindoId, setDecidindoId] = useState<string>();
  const [formDecisao, setFormDecisao] = useState({ decisorId: "", justificativa: "" });
  const [enviandoDecisao, setEnviandoDecisao] = useState(false);
  const [erroDecisao, setErroDecisao] = useState<string>();

  async function carregarEmpregados() {
    try {
      const r = await fetch("/api/autoatendimento/empregados");
      const j = await r.json();
      if (j.ok) setEmpregados(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  async function carregarSolicitacoes() {
    try {
      const r = await fetch("/api/autoatendimento");
      const j = await r.json();
      if (j.ok) setSolicitacoes(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarEmpregados(); carregarSolicitacoes(); }, []);

  async function criarSolicitacao() {
    if (!formSolicitacao.tipo) return;
    setErroSolicitacao(undefined);
    setEnviandoSolicitacao(true);
    try {
      const r = await fetch("/api/autoatendimento", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empregadoId: formSolicitacao.empregadoId, tipo: formSolicitacao.tipo, descricao: descricaoFinal }),
      });
      const j = await r.json();
      if (!j.ok) setErroSolicitacao(j.error?.mensagem);
      else {
        setFormSolicitacao({ empregadoId: "", tipo: "", descricao: "", feriasInicio: "", feriasTermino: "" });
        await carregarSolicitacoes();
      }
    } catch {
      setErroSolicitacao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoSolicitacao(false); }
  }

  function abrirDecisao(id: string) {
    setDecidindoId(id);
    setFormDecisao({ decisorId: "", justificativa: "" });
    setErroDecisao(undefined);
  }

  async function decidir(id: string, aprovar: boolean) {
    setErroDecisao(undefined);
    setEnviandoDecisao(true);
    try {
      const r = await fetch(`/api/autoatendimento/${id}/decidir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decisorId: formDecisao.decisorId, aprovar, justificativa: formDecisao.justificativa || undefined }),
      });
      const j = await r.json();
      if (!j.ok) setErroDecisao(j.error?.mensagem);
      else {
        setDecidindoId(undefined);
        await carregarSolicitacoes();
      }
    } catch {
      setErroDecisao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoDecisao(false); }
  }

  const pendentes = solicitacoes.filter((s) => s.status === "PENDENTE").length;
  const aprovadas = solicitacoes.filter((s) => s.status === "APROVADA").length;
  const rejeitadas = solicitacoes.filter((s) => s.status === "REJEITADA").length;

  const kpis = [
    { label: "Pendentes", valor: String(pendentes), icon: Clock },
    { label: "Aprovadas", valor: String(aprovadas), icon: CheckCircle2 },
    { label: "Rejeitadas", valor: String(rejeitadas), icon: XCircle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
          <UserCheck className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Escopo ampliado · R48</p>
          <h1 className="text-2xl font-semibold tracking-tight">Portal de autoatendimento</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            O colaborador registra a solicitação; um gestor decide. <strong className="text-foreground">Segregação de funções</strong>:
            quem solicitou nunca pode decidir a própria solicitação, e toda rejeição exige justificativa.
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

      {/* Solicitações */}
      <Card>
        <CardHeader>
          <CardTitle>Solicitações</CardTitle>
          <CardDescription>Pendentes podem ser decididas por qualquer empregado, exceto pelo próprio solicitante.</CardDescription>
        </CardHeader>
        <CardContent>
          {solicitacoes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma solicitação ainda — use <strong className="text-foreground">Nova solicitação</strong> mais abaixo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Solicitante</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Decisor</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {solicitacoes.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell>{s.empregado.nome} <span className="text-xs text-muted-foreground">({s.empregado.matricula})</span></TableCell>
                    <TableCell className="text-xs">{ROTULO_TIPO[s.tipo]}</TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xs truncate">{s.descricao}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={ROTULO_STATUS[s.status].className}>{ROTULO_STATUS[s.status].texto}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {s.decisor ? `${s.decisor.nome}${s.justificativaDecisao ? " — " + s.justificativaDecisao : ""}` : "—"}
                    </TableCell>
                    <TableCell>
                      {s.status === "PENDENTE" && (
                        <Button size="sm" variant="outline" onClick={() => abrirDecisao(s.id)}>Decidir</Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {decidindoId && (
            <div className="mt-4 space-y-3 rounded-lg border p-4">
              <h3 className="text-sm font-medium">Decidir solicitação</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Quem está decidindo</Label>
                  <Select value={formDecisao.decisorId} onValueChange={(v) => setFormDecisao({ ...formDecisao, decisorId: v })}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="Selecione o empregado..." /></SelectTrigger>
                    <SelectContent>
                      {empregados.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome} ({e.matricula})</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Justificativa (obrigatória se rejeitar)</Label>
                  <Input
                    placeholder="Motivo da decisão"
                    value={formDecisao.justificativa}
                    onChange={(e) => setFormDecisao({ ...formDecisao, justificativa: e.target.value })}
                  />
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" disabled={enviandoDecisao || !formDecisao.decisorId} onClick={() => decidir(decidindoId, true)}>
                  <ThumbsUp className="h-4 w-4" /> Aprovar
                </Button>
                <Button size="sm" variant="outline" disabled={enviandoDecisao || !formDecisao.decisorId} onClick={() => decidir(decidindoId, false)}>
                  <ThumbsDown className="h-4 w-4" /> Rejeitar
                </Button>
                <Button size="sm" variant="ghost" disabled={enviandoDecisao} onClick={() => setDecidindoId(undefined)}>Cancelar</Button>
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

      {/* Nova solicitação */}
      <Card>
        <CardHeader>
          <CardTitle>Nova solicitação</CardTitle>
          <CardDescription>Escolha o colaborador que está solicitando, o tipo e descreva o pedido.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Solicitante</Label>
              <Select value={formSolicitacao.empregadoId} onValueChange={(v) => setFormSolicitacao({ ...formSolicitacao, empregadoId: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {empregados.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome} ({e.matricula})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select
                value={formSolicitacao.tipo}
                onValueChange={(v) => setFormSolicitacao({ ...formSolicitacao, tipo: v as TipoSolicitacaoAutoatendimento, descricao: "", feriasInicio: "", feriasTermino: "" })}
              >
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(ROTULO_TIPO) as TipoSolicitacaoAutoatendimento[]).map((t) => (
                    <SelectItem key={t} value={t}>{ROTULO_TIPO[t]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {ehFerias ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Início das férias</Label>
                <Input
                  type="date"
                  value={formSolicitacao.feriasInicio}
                  onChange={(e) => setFormSolicitacao({ ...formSolicitacao, feriasInicio: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Término das férias</Label>
                <Input
                  type="date"
                  min={formSolicitacao.feriasInicio || undefined}
                  value={formSolicitacao.feriasTermino}
                  onChange={(e) => setFormSolicitacao({ ...formSolicitacao, feriasTermino: e.target.value })}
                />
              </div>
              {formSolicitacao.feriasInicio && formSolicitacao.feriasTermino && !feriasPeriodoValido && (
                <p className="text-xs text-destructive sm:col-span-2">O término não pode ser antes do início.</p>
              )}
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Input
                placeholder="Descreva o pedido"
                value={formSolicitacao.descricao}
                onChange={(e) => setFormSolicitacao({ ...formSolicitacao, descricao: e.target.value })}
                disabled={!formSolicitacao.tipo}
              />
            </div>
          )}

          <Button
            onClick={criarSolicitacao}
            disabled={
              enviandoSolicitacao ||
              !formSolicitacao.empregadoId ||
              !formSolicitacao.tipo ||
              (ehFerias ? !feriasPeriodoValido : !formSolicitacao.descricao)
            }
          >
            {enviandoSolicitacao ? "Gravando..." : "Enviar solicitação"}
          </Button>
          {empregados.length === 0 && (
            <p className="text-xs text-muted-foreground">Nenhum empregado cadastrado ainda — cadastre um em <strong className="text-foreground">Folha de pagamento</strong> primeiro.</p>
          )}
          {erroSolicitacao && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao enviar</AlertTitle>
              <AlertDescription>{erroSolicitacao}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
