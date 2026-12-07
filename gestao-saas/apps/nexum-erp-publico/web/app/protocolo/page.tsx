"use client";
// R53 — Protocolo e tramitação de processos (escopo ampliado, R43+): autuação com numeração
// AAAA/NNNNNN (sequencial calculado em tempo real, nunca hardcoded), tramitação entre setores
// (linha do tempo, mesmo padrão de "cada linha é um passo" do R17/R43), controle de prazo
// (calculado no código a partir da data de autuação + prazo em dias) e busca por número,
// assunto ou interessado.
import { useEffect, useState } from "react";
import { AlertCircle, Archive, CheckCircle2, Clock, FileStack, Search, Send } from "lucide-react";
import type { Processo } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const dataBr = (v: string) => new Date(v + "T00:00:00").toLocaleDateString("pt-BR");

const ROTULO_STATUS: Record<Processo["status"], { texto: string; className: string }> = {
  ABERTO: { texto: "Aberto", className: "bg-muted text-muted-foreground border-border" },
  EM_TRAMITACAO: { texto: "Em tramitação", className: "bg-chart-4/15 text-chart-4 border-chart-4/30" },
  CONCLUIDO: { texto: "Concluído", className: "bg-chart-2/15 text-chart-2 border-chart-2/30" },
  ARQUIVADO: { texto: "Arquivado", className: "bg-muted text-muted-foreground border-border" },
};

const ROTULO_PRAZO: Record<Processo["statusPrazo"], { texto: string; className: string }> = {
  DENTRO_DO_PRAZO: { texto: "Dentro do prazo", className: "text-chart-2" },
  PROXIMO_DO_VENCIMENTO: { texto: "Próximo do vencimento", className: "text-chart-4" },
  VENCIDO: { texto: "Vencido", className: "text-destructive" },
};

export default function ProtocoloPage() {
  const [processos, setProcessos] = useState<Processo[]>([]);
  const [busca, setBusca] = useState("");
  const [selecionado, setSelecionado] = useState<Processo>();

  const [formProcesso, setFormProcesso] = useState({ assunto: "", interessado: "", setorOrigem: "", prazoDias: "30", dataAutuacao: "" });
  const [enviandoProcesso, setEnviandoProcesso] = useState(false);
  const [erroProcesso, setErroProcesso] = useState<string>();

  const [formTramitar, setFormTramitar] = useState({ setorDestino: "", observacao: "" });
  const [enviandoTramitar, setEnviandoTramitar] = useState(false);
  const [erroAcao, setErroAcao] = useState<string>();
  const [processando, setProcessando] = useState(false);

  async function carregarProcessos(termo?: string) {
    try {
      const params = termo ? `?busca=${encodeURIComponent(termo)}` : "";
      const r = await fetch(`/api/protocolo/processos${params}`);
      const j = await r.json();
      if (j.ok) setProcessos(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarProcessos(); }, []);

  function selecionar(p: Processo) {
    setSelecionado(p);
    setFormTramitar({ setorDestino: "", observacao: "" });
    setErroAcao(undefined);
  }

  async function autuarProcesso() {
    setErroProcesso(undefined);
    setEnviandoProcesso(true);
    try {
      const r = await fetch("/api/protocolo/processos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formProcesso),
      });
      const j = await r.json();
      if (!j.ok) setErroProcesso(j.error?.mensagem);
      else {
        setFormProcesso({ assunto: "", interessado: "", setorOrigem: "", prazoDias: "30", dataAutuacao: "" });
        await carregarProcessos(busca);
      }
    } catch {
      setErroProcesso("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoProcesso(false); }
  }

  async function tramitar() {
    if (!selecionado) return;
    setErroAcao(undefined);
    setEnviandoTramitar(true);
    try {
      const r = await fetch(`/api/protocolo/processos/${selecionado.id}/tramitar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formTramitar),
      });
      const j = await r.json();
      if (!j.ok) setErroAcao(j.error?.mensagem);
      else {
        setSelecionado(j.data);
        setFormTramitar({ setorDestino: "", observacao: "" });
        await carregarProcessos(busca);
      }
    } catch {
      setErroAcao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoTramitar(false); }
  }

  async function finalizar(acao: "concluir" | "arquivar") {
    if (!selecionado) return;
    setErroAcao(undefined);
    setProcessando(true);
    try {
      const r = await fetch(`/api/protocolo/processos/${selecionado.id}/${acao}`, { method: "POST" });
      const j = await r.json();
      if (!j.ok) setErroAcao(j.error?.mensagem);
      else {
        setSelecionado(j.data);
        await carregarProcessos(busca);
      }
    } catch {
      setErroAcao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setProcessando(false); }
  }

  const emTramitacao = processos.filter((p) => p.status === "EM_TRAMITACAO" || p.status === "ABERTO").length;
  const vencidos = processos.filter((p) => p.statusPrazo === "VENCIDO" && p.status !== "CONCLUIDO" && p.status !== "ARQUIVADO").length;
  const proximos = processos.filter((p) => p.statusPrazo === "PROXIMO_DO_VENCIMENTO" && p.status !== "CONCLUIDO" && p.status !== "ARQUIVADO").length;

  const kpis = [
    { label: "Processos ativos", valor: String(emTramitacao), icon: FileStack },
    { label: "Próximos do vencimento", valor: String(proximos), icon: Clock },
    { label: "Vencidos", valor: String(vencidos), icon: AlertCircle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-5/15 text-chart-5">
          <FileStack className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Escopo ampliado · R53</p>
          <h1 className="text-2xl font-semibold tracking-tight">Protocolo e tramitação de processos</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Autuação com numeração <strong className="text-foreground">AAAA/NNNNNN</strong> (sequencial real do
            ano), tramitação entre setores e controle de prazo calculado automaticamente.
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

      {/* Processos + busca */}
      <Card>
        <CardHeader>
          <CardTitle>Processos</CardTitle>
          <CardDescription>Busque por número, assunto ou interessado. Clique numa linha para tramitar/concluir/arquivar.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input placeholder="Buscar..." value={busca} onChange={(e) => setBusca(e.target.value)} onKeyDown={(e) => e.key === "Enter" && carregarProcessos(busca)} />
            <Button variant="outline" onClick={() => carregarProcessos(busca)}><Search className="h-4 w-4" /> Buscar</Button>
          </div>
          {processos.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum processo ainda — use <strong className="text-foreground">Autuar processo</strong> mais abaixo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Número</TableHead>
                  <TableHead>Assunto</TableHead>
                  <TableHead>Interessado</TableHead>
                  <TableHead>Setor atual</TableHead>
                  <TableHead>Prazo</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {processos.map((p) => (
                  <TableRow key={p.id} onClick={() => selecionar(p)} className={cn("cursor-pointer", selecionado?.id === p.id && "bg-accent/50")}>
                    <TableCell className="font-mono text-xs">{p.numeroProtocolo}</TableCell>
                    <TableCell>{p.assunto}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{p.interessado}</TableCell>
                    <TableCell className="text-xs">{p.setorAtual}</TableCell>
                    <TableCell className={cn("text-xs font-medium", ROTULO_PRAZO[p.statusPrazo].className)}>
                      {ROTULO_PRAZO[p.statusPrazo].texto} ({p.diasRestantes >= 0 ? `${p.diasRestantes}d restantes` : `${Math.abs(p.diasRestantes)}d de atraso`})
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={ROTULO_STATUS[p.status].className}>{ROTULO_STATUS[p.status].texto}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Detalhe do processo selecionado */}
      {selecionado && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>{selecionado.numeroProtocolo} — {selecionado.assunto}</CardTitle>
                <CardDescription>Interessado: {selecionado.interessado} · autuado em {dataBr(selecionado.dataAutuacao)}</CardDescription>
              </div>
              <Badge variant="outline" className={ROTULO_STATUS[selecionado.status].className}>{ROTULO_STATUS[selecionado.status].texto}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="mb-2 text-sm font-medium">Linha do tempo</h3>
              {selecionado.tramitacoes.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhuma tramitação ainda — processo autuado no setor {selecionado.setorAtual}.</p>
              ) : (
                <ul className="space-y-2">
                  {selecionado.tramitacoes.map((t) => (
                    <li key={t.id} className="border-l-2 border-border pl-3 text-xs">
                      <span className="font-mono text-muted-foreground">{new Date(t.tramitadoEm).toLocaleString("pt-BR")}</span>
                      {" — "}<strong className="text-foreground">{t.setorOrigem}</strong> → <strong className="text-foreground">{t.setorDestino}</strong>
                      {t.observacao && <span className="text-muted-foreground"> ({t.observacao})</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {(selecionado.status === "ABERTO" || selecionado.status === "EM_TRAMITACAO") && (
              <div className="space-y-3 border-t pt-4">
                <h3 className="text-sm font-medium">Tramitar / finalizar</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input placeholder="Setor de destino" value={formTramitar.setorDestino} onChange={(e) => setFormTramitar({ ...formTramitar, setorDestino: e.target.value })} />
                  <Input placeholder="Observação (opcional)" value={formTramitar.observacao} onChange={(e) => setFormTramitar({ ...formTramitar, observacao: e.target.value })} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" disabled={enviandoTramitar || !formTramitar.setorDestino} onClick={tramitar}>
                    <Send className="h-4 w-4" /> Tramitar
                  </Button>
                  <Button size="sm" variant="outline" disabled={processando} onClick={() => finalizar("concluir")}>
                    <CheckCircle2 className="h-4 w-4" /> Concluir
                  </Button>
                  <Button size="sm" variant="outline" disabled={processando} onClick={() => finalizar("arquivar")}>
                    <Archive className="h-4 w-4" /> Arquivar
                  </Button>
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
      )}

      {/* Autuar processo */}
      <Card>
        <CardHeader>
          <CardTitle>Autuar processo</CardTitle>
          <CardDescription>O número de protocolo é gerado automaticamente (AAAA/NNNNNN).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Assunto</Label>
              <Input placeholder="Ex.: Pedido de reconsideração" value={formProcesso.assunto} onChange={(e) => setFormProcesso({ ...formProcesso, assunto: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Interessado</Label>
              <Input placeholder="Nome do requerente" value={formProcesso.interessado} onChange={(e) => setFormProcesso({ ...formProcesso, interessado: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Setor de origem</Label>
              <Input placeholder="Ex.: Protocolo Geral" value={formProcesso.setorOrigem} onChange={(e) => setFormProcesso({ ...formProcesso, setorOrigem: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data de autuação</Label>
              <Input type="date" value={formProcesso.dataAutuacao} onChange={(e) => setFormProcesso({ ...formProcesso, dataAutuacao: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Prazo (dias)</Label>
              <Input placeholder="30" value={formProcesso.prazoDias} onChange={(e) => setFormProcesso({ ...formProcesso, prazoDias: e.target.value })} />
            </div>
          </div>
          <Button
            onClick={autuarProcesso}
            disabled={enviandoProcesso || !formProcesso.assunto || !formProcesso.interessado || !formProcesso.setorOrigem || !formProcesso.dataAutuacao || !formProcesso.prazoDias}
          >
            {enviandoProcesso ? "Autuando..." : "Autuar"}
          </Button>
          {erroProcesso && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao autuar</AlertTitle>
              <AlertDescription>{erroProcesso}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
