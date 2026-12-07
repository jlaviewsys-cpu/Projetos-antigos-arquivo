"use client";
// R50 — Motor de workflow/BPM genérico e reutilizável entre módulos (escopo ampliado,
// R43+): hoje cada bloqueio de aprovação (R07, R17, R20, R22...) é uma regra própria dentro
// do seu módulo. Este motor é genérico — uma definição de fluxo (lista ordenada de etapas,
// cada uma com um aprovador designado) pode ser instanciada contra QUALQUER entidade de
// qualquer módulo. Aprovar avança para a próxima etapa; rejeitar (com justificativa
// obrigatória) encerra o fluxo inteiro. Clique numa instância para ver a linha do tempo
// completa e decidir a etapa atual.
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, GitBranch, Plus, ThumbsDown, ThumbsUp, Trash2, XCircle } from "lucide-react";
import type { EtapaWorkflow, TipoEntidadeWorkflow, WorkflowDefinicao, WorkflowInstancia } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const ROTULO_STATUS: Record<WorkflowInstancia["status"], { texto: string; className: string }> = {
  EM_ANDAMENTO: { texto: "Em andamento", className: "bg-chart-4/15 text-chart-4 border-chart-4/30" },
  APROVADO: { texto: "Aprovado", className: "bg-chart-2/15 text-chart-2 border-chart-2/30" },
  REJEITADO: { texto: "Rejeitado", className: "bg-destructive/15 text-destructive border-destructive/30" },
};

const ROTULO_ENTIDADE: Record<TipoEntidadeWorkflow, string> = {
  CONTRATO: "Contrato",
  COMPRA: "Compra",
  FERIAS: "Férias",
  OUTRO: "Outro",
};

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (v: string) => (v ? new Date(v + "T00:00:00").toLocaleDateString("pt-BR") : "");

function resumoDetalhes(tipo: TipoEntidadeWorkflow, detalhes: Record<string, unknown>): string {
  if (tipo === "COMPRA") return `${brl(Number(detalhes.valor ?? 0))} — ${detalhes.justificativa ?? ""}`;
  if (tipo === "CONTRATO") return `${brl(Number(detalhes.valor ?? 0))} — vigência de ${dataBr(String(detalhes.dataInicio ?? ""))} a ${dataBr(String(detalhes.dataFim ?? ""))}`;
  if (tipo === "FERIAS") return `Férias de ${dataBr(String(detalhes.dataInicio ?? ""))} a ${dataBr(String(detalhes.dataFim ?? ""))}`;
  return String(detalhes.descricao ?? "—");
}

export default function WorkflowPage() {
  const [definicoes, setDefinicoes] = useState<WorkflowDefinicao[]>([]);
  const [instancias, setInstancias] = useState<WorkflowInstancia[]>([]);
  const [selecionada, setSelecionada] = useState<WorkflowInstancia>();

  const [aprovadoresDefinicao, setAprovadoresDefinicao] = useState<string[]>([""]);
  const [formDefinicao, setFormDefinicao] = useState({ nome: "" });
  const [enviandoDefinicao, setEnviandoDefinicao] = useState(false);
  const [erroDefinicao, setErroDefinicao] = useState<string>();

  const [formInstancia, setFormInstancia] = useState({
    definicaoId: "",
    entidadeTipo: "" as TipoEntidadeWorkflow | "",
    entidadeId: "",
    valor: "",
    dataInicio: "",
    dataFim: "",
    justificativa: "",
    descricao: "",
  });
  const [enviandoInstancia, setEnviandoInstancia] = useState(false);
  const [erroInstancia, setErroInstancia] = useState<string>();

  const [formDecisao, setFormDecisao] = useState({ justificativa: "" });
  const [enviandoDecisao, setEnviandoDecisao] = useState(false);
  const [erroDecisao, setErroDecisao] = useState<string>();

  async function carregarDefinicoes() {
    try {
      const r = await fetch("/api/workflow/definicoes");
      const j = await r.json();
      if (j.ok) setDefinicoes(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  async function carregarInstancias() {
    try {
      const r = await fetch("/api/workflow/instancias");
      const j = await r.json();
      if (j.ok) {
        setInstancias(j.data);
        setSelecionada((atual) => (atual ? j.data.find((i: WorkflowInstancia) => i.id === atual.id) : undefined));
      }
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarDefinicoes(); carregarInstancias(); }, []);

  function atualizarAprovador(idx: number, valor: string) {
    setAprovadoresDefinicao((atual) => atual.map((a, i) => (i === idx ? valor : a)));
  }
  function adicionarEtapa() {
    setAprovadoresDefinicao((atual) => [...atual, ""]);
  }
  function removerEtapa(idx: number) {
    setAprovadoresDefinicao((atual) => (atual.length === 1 ? atual : atual.filter((_, i) => i !== idx)));
  }

  async function criarDefinicao() {
    setErroDefinicao(undefined);
    setEnviandoDefinicao(true);
    try {
      const etapas: EtapaWorkflow[] = aprovadoresDefinicao
        .filter((a) => a.trim())
        .map((aprovador, i) => ({ nome: `Etapa ${i + 1}`, aprovador: aprovador.trim() }));
      const r = await fetch("/api/workflow/definicoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: formDefinicao.nome, etapas }),
      });
      const j = await r.json();
      if (!j.ok) setErroDefinicao(j.error?.mensagem);
      else {
        setFormDefinicao({ nome: "" });
        setAprovadoresDefinicao([""]);
        await carregarDefinicoes();
      }
    } catch {
      setErroDefinicao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoDefinicao(false); }
  }

  async function iniciarInstancia() {
    if (!formInstancia.entidadeTipo) return;
    setErroInstancia(undefined);
    setEnviandoInstancia(true);
    try {
      let detalhes: Record<string, unknown> = {};
      if (formInstancia.entidadeTipo === "COMPRA") detalhes = { valor: Number(formInstancia.valor.replace(",", ".")), justificativa: formInstancia.justificativa };
      else if (formInstancia.entidadeTipo === "CONTRATO") detalhes = { valor: Number(formInstancia.valor.replace(",", ".")), dataInicio: formInstancia.dataInicio, dataFim: formInstancia.dataFim };
      else if (formInstancia.entidadeTipo === "FERIAS") detalhes = { dataInicio: formInstancia.dataInicio, dataFim: formInstancia.dataFim };
      else detalhes = { descricao: formInstancia.descricao };

      const r = await fetch("/api/workflow/instancias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          definicaoId: formInstancia.definicaoId,
          entidadeTipo: formInstancia.entidadeTipo,
          entidadeId: formInstancia.entidadeId,
          detalhes,
        }),
      });
      const j = await r.json();
      if (!j.ok) setErroInstancia(j.error?.mensagem);
      else {
        setFormInstancia({ definicaoId: "", entidadeTipo: "", entidadeId: "", valor: "", dataInicio: "", dataFim: "", justificativa: "", descricao: "" });
        await carregarInstancias();
      }
    } catch {
      setErroInstancia("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoInstancia(false); }
  }

  function selecionar(inst: WorkflowInstancia) {
    setSelecionada(inst);
    setFormDecisao({ justificativa: "" });
    setErroDecisao(undefined);
  }

  async function decidir(aprovar: boolean) {
    if (!selecionada?.proximoAprovador) return;
    setErroDecisao(undefined);
    setEnviandoDecisao(true);
    try {
      const r = await fetch(`/api/workflow/instancias/${selecionada.id}/decidir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decisorNome: selecionada.proximoAprovador, aprovar, justificativa: formDecisao.justificativa || undefined }),
      });
      const j = await r.json();
      if (!j.ok) setErroDecisao(j.error?.mensagem);
      else {
        setSelecionada(j.data);
        setFormDecisao({ justificativa: "" });
        await carregarInstancias();
      }
    } catch {
      setErroDecisao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoDecisao(false); }
  }

  const emAndamento = instancias.filter((i) => i.status === "EM_ANDAMENTO").length;
  const aprovadas = instancias.filter((i) => i.status === "APROVADO").length;
  const rejeitadas = instancias.filter((i) => i.status === "REJEITADO").length;

  const kpis = [
    { label: "Definições cadastradas", valor: String(definicoes.length), icon: GitBranch },
    { label: "Em andamento", valor: String(emAndamento), icon: Clock },
    { label: "Aprovadas", valor: String(aprovadas), icon: CheckCircle2 },
    { label: "Rejeitadas", valor: String(rejeitadas), icon: XCircle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2">
          <GitBranch className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Governança e plataforma · R50</p>
          <h1 className="text-2xl font-semibold tracking-tight">Motor de workflow/BPM genérico</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Defina um fluxo com etapas em ordem, cada uma com um aprovador designado, e instancie
            contra qualquer entidade. Aprovar avança para a próxima etapa;{" "}
            <strong className="text-foreground">rejeitar encerra o fluxo inteiro</strong> e exige justificativa.
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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

      {/* Instâncias */}
      <Card>
        <CardHeader>
          <CardTitle>Instâncias de fluxo</CardTitle>
          <CardDescription>Clique numa linha para ver a linha do tempo completa e decidir a etapa atual.</CardDescription>
        </CardHeader>
        <CardContent>
          {instancias.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma instância ainda — cadastre uma definição e depois use <strong className="text-foreground">Iniciar fluxo</strong> mais abaixo.
            </p>
          ) : (
            <>
              {/* Telas reduzidas: cards empilhados em vez de tabela — evita rolagem horizontal ao aprovar pelo celular */}
              <div className="space-y-2 sm:hidden">
                {instancias.map((inst) => (
                  <button
                    key={inst.id}
                    type="button"
                    onClick={() => selecionar(inst)}
                    className={cn(
                      "w-full space-y-1.5 rounded-lg border p-3 text-left text-sm",
                      selecionada?.id === inst.id && "border-primary bg-accent/50"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium">{inst.definicao.nome}</span>
                      <Badge variant="outline" className={ROTULO_STATUS[inst.status].className}>{ROTULO_STATUS[inst.status].texto}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">{ROTULO_ENTIDADE[inst.entidadeTipo]} · {inst.entidadeId}</p>
                    <p className="text-xs">
                      Etapa: {inst.definicao.etapas[inst.etapaAtual]?.nome ?? "—"}
                      <span className="text-muted-foreground"> ({Math.min(inst.etapaAtual + 1, inst.definicao.etapas.length)}/{inst.definicao.etapas.length})</span>
                    </p>
                    {inst.proximoAprovador && <p className="text-xs font-medium">Aprovador: {inst.proximoAprovador}</p>}
                  </button>
                ))}
              </div>

              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fluxo</TableHead>
                      <TableHead>Entidade</TableHead>
                      <TableHead>Etapa atual</TableHead>
                      <TableHead>Próximo aprovador</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {instancias.map((inst) => (
                      <TableRow key={inst.id} onClick={() => selecionar(inst)} className={cn("cursor-pointer", selecionada?.id === inst.id && "bg-accent/50")}>
                        <TableCell>{inst.definicao.nome}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{ROTULO_ENTIDADE[inst.entidadeTipo]} · {inst.entidadeId}</TableCell>
                        <TableCell className="text-xs">
                          {inst.definicao.etapas[inst.etapaAtual]?.nome ?? "—"}
                          <span className="text-muted-foreground"> ({Math.min(inst.etapaAtual + 1, inst.definicao.etapas.length)}/{inst.definicao.etapas.length})</span>
                        </TableCell>
                        <TableCell className="text-xs font-medium">{inst.proximoAprovador ?? "—"}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={ROTULO_STATUS[inst.status].className}>{ROTULO_STATUS[inst.status].texto}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Detalhe da instância selecionada — linha do tempo + decisão */}
      {selecionada && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>{selecionada.definicao.nome} — {ROTULO_ENTIDADE[selecionada.entidadeTipo]} {selecionada.entidadeId}</CardTitle>
                <CardDescription>{resumoDetalhes(selecionada.entidadeTipo, selecionada.detalhes)}</CardDescription>
              </div>
              <Badge variant="outline" className={ROTULO_STATUS[selecionada.status].className}>{ROTULO_STATUS[selecionada.status].texto}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="mb-2 text-sm font-medium">Linha do tempo</h3>
              <ul className="space-y-2">
                {selecionada.definicao.etapas.map((etapa, idx) => {
                  const decisao = selecionada.historico.find((h) => h.etapaIndex === idx);
                  const ehAtual = idx === selecionada.etapaAtual && selecionada.status === "EM_ANDAMENTO";
                  return (
                    <li
                      key={idx}
                      className={cn(
                        "flex items-start gap-2.5 rounded-lg border p-2.5 text-xs",
                        ehAtual && "border-chart-4/40 bg-chart-4/10",
                        decisao?.aprovado === true && "border-chart-2/30",
                        decisao?.aprovado === false && "border-destructive/30 bg-destructive/10"
                      )}
                    >
                      {decisao ? (
                        decisao.aprovado ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-chart-2" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                      ) : (
                        <Clock className={cn("mt-0.5 h-4 w-4 shrink-0", ehAtual ? "text-chart-4" : "text-muted-foreground")} />
                      )}
                      <div className="space-y-0.5">
                        <p className="font-medium text-foreground">
                          {etapa.nome} <span className="font-normal text-muted-foreground">— aprovador designado: {etapa.aprovador}</span>
                        </p>
                        {decisao ? (
                          <p className="text-muted-foreground">
                            {decisao.aprovado ? "Aprovado" : "Rejeitado"} por <strong className="text-foreground">{decisao.decisorNome}</strong> em{" "}
                            {new Date(decisao.decididoEm).toLocaleString("pt-BR")}
                            {decisao.justificativa && <> — {decisao.justificativa}</>}
                          </p>
                        ) : ehAtual ? (
                          <p className="text-chart-4">Pendente de decisão</p>
                        ) : (
                          <p className="text-muted-foreground">Aguardando etapas anteriores</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            {selecionada.status === "EM_ANDAMENTO" && (
              <div className="space-y-3 border-t pt-4">
                <h3 className="text-sm font-medium">
                  Decidir etapa atual — <span className="font-normal text-muted-foreground">aprovador: {selecionada.proximoAprovador}</span>
                </h3>
                <div className="max-w-sm space-y-1.5">
                  <Label>Justificativa (obrigatória se rejeitar)</Label>
                  <Input
                    placeholder="Motivo da decisão"
                    value={formDecisao.justificativa}
                    onChange={(e) => setFormDecisao({ ...formDecisao, justificativa: e.target.value })}
                  />
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button className="flex-1 sm:flex-none" disabled={enviandoDecisao} onClick={() => decidir(true)}>
                    <ThumbsUp className="h-4 w-4" /> Aprovar
                  </Button>
                  <Button className="flex-1 sm:flex-none" variant="outline" disabled={enviandoDecisao} onClick={() => decidir(false)}>
                    <ThumbsDown className="h-4 w-4" /> Rejeitar
                  </Button>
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
      )}

      {/* Iniciar fluxo */}
      <Card>
        <CardHeader>
          <CardTitle>Iniciar fluxo</CardTitle>
          <CardDescription>Escolha a definição e o tipo de entidade — os campos mudam conforme o tipo.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Definição de fluxo</Label>
              <Select value={formInstancia.definicaoId} onValueChange={(v) => setFormInstancia({ ...formInstancia, definicaoId: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {definicoes.map((d) => <SelectItem key={d.id} value={d.id}>{d.nome} ({d.etapas.length} etapas)</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Tipo de entidade</Label>
              <Select value={formInstancia.entidadeTipo} onValueChange={(v) => setFormInstancia({ ...formInstancia, entidadeTipo: v as TipoEntidadeWorkflow })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(ROTULO_ENTIDADE) as TipoEntidadeWorkflow[]).map((t) => <SelectItem key={t} value={t}>{ROTULO_ENTIDADE[t]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Identificador</Label>
              <Input
                placeholder="Ex.: CT-2026-001"
                value={formInstancia.entidadeId}
                onChange={(e) => setFormInstancia({ ...formInstancia, entidadeId: e.target.value })}
              />
            </div>
          </div>

          {formInstancia.entidadeTipo === "COMPRA" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Valor (R$)</Label>
                <Input placeholder="15000,00" value={formInstancia.valor} onChange={(e) => setFormInstancia({ ...formInstancia, valor: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Justificativa</Label>
                <Input placeholder="Motivo da compra" value={formInstancia.justificativa} onChange={(e) => setFormInstancia({ ...formInstancia, justificativa: e.target.value })} />
              </div>
            </div>
          )}
          {formInstancia.entidadeTipo === "CONTRATO" && (
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Valor (R$)</Label>
                <Input placeholder="120000,00" value={formInstancia.valor} onChange={(e) => setFormInstancia({ ...formInstancia, valor: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Início da vigência</Label>
                <Input type="date" value={formInstancia.dataInicio} onChange={(e) => setFormInstancia({ ...formInstancia, dataInicio: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Fim da vigência</Label>
                <Input type="date" min={formInstancia.dataInicio || undefined} value={formInstancia.dataFim} onChange={(e) => setFormInstancia({ ...formInstancia, dataFim: e.target.value })} />
              </div>
            </div>
          )}
          {formInstancia.entidadeTipo === "FERIAS" && (
            <div className="grid gap-4 sm:grid-cols-2 max-w-md">
              <div className="space-y-1.5">
                <Label>Início das férias</Label>
                <Input type="date" value={formInstancia.dataInicio} onChange={(e) => setFormInstancia({ ...formInstancia, dataInicio: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Término das férias</Label>
                <Input type="date" min={formInstancia.dataInicio || undefined} value={formInstancia.dataFim} onChange={(e) => setFormInstancia({ ...formInstancia, dataFim: e.target.value })} />
              </div>
            </div>
          )}
          {formInstancia.entidadeTipo === "OUTRO" && (
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Input placeholder="Descreva o que está passando por aprovação" value={formInstancia.descricao} onChange={(e) => setFormInstancia({ ...formInstancia, descricao: e.target.value })} />
            </div>
          )}

          <Button
            onClick={iniciarInstancia}
            disabled={
              enviandoInstancia ||
              !formInstancia.definicaoId ||
              !formInstancia.entidadeTipo ||
              !formInstancia.entidadeId ||
              (formInstancia.entidadeTipo === "COMPRA" && (!formInstancia.valor || !formInstancia.justificativa)) ||
              (formInstancia.entidadeTipo === "CONTRATO" && (!formInstancia.valor || !formInstancia.dataInicio || !formInstancia.dataFim)) ||
              (formInstancia.entidadeTipo === "FERIAS" && (!formInstancia.dataInicio || !formInstancia.dataFim)) ||
              (formInstancia.entidadeTipo === "OUTRO" && !formInstancia.descricao)
            }
          >
            {enviandoInstancia ? "Iniciando..." : "Iniciar fluxo"}
          </Button>
          {definicoes.length === 0 && (
            <p className="text-xs text-muted-foreground">Nenhuma definição cadastrada ainda — cadastre uma abaixo primeiro.</p>
          )}
          {erroInstancia && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao iniciar</AlertTitle>
              <AlertDescription>{erroInstancia}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Cadastrar definição de fluxo */}
      <Card>
        <CardHeader>
          <CardTitle>Cadastrar definição de fluxo</CardTitle>
          <CardDescription>Etapas em ordem — informe o responsável corporativo por cada uma (cargo/papel, não nome de pessoa).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nome do fluxo</Label>
            <Input
              placeholder="Ex.: Aprovação de contrato"
              value={formDefinicao.nome}
              onChange={(e) => setFormDefinicao({ nome: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>Etapas</Label>
            <div className="space-y-2">
              {aprovadoresDefinicao.map((aprovador, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-[140px_1fr_auto] items-center">
                  <span className="flex h-9 items-center rounded-md border border-input bg-muted px-3 text-sm text-muted-foreground">
                    Etapa {idx + 1}
                  </span>
                  <Input
                    placeholder="Responsável — ex.: Gestor imediato, Gerente de departamento"
                    value={aprovador}
                    onChange={(e) => atualizarAprovador(idx, e.target.value)}
                  />
                  <Button type="button" size="icon" variant="ghost" disabled={aprovadoresDefinicao.length === 1} onClick={() => removerEtapa(idx)} aria-label="Remover etapa">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            <Button type="button" size="sm" variant="outline" onClick={adicionarEtapa}>
              <Plus className="h-4 w-4" /> Adicionar etapa
            </Button>
          </div>

          <Button
            onClick={criarDefinicao}
            disabled={enviandoDefinicao || !formDefinicao.nome || !aprovadoresDefinicao.some((a) => a.trim())}
          >
            {enviandoDefinicao ? "Gravando..." : "Cadastrar definição"}
          </Button>
          {erroDefinicao && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao cadastrar</AlertTitle>
              <AlertDescription>{erroDefinicao}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
