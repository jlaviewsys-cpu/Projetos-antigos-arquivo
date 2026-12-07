"use client";
// R43 — Licitação e pregão eletrônico interno (escopo ampliado, R43+): o órgão RODANDO sua
// própria licitação. Cadastra o edital com itens, abre a sessão de lances (regra: só aceita
// lance MENOR que o vigente do item), encerra, gera a ata, homologa e adjudica — máquina de
// estados RASCUNHO → EM_SESSAO → ENCERRADA → HOMOLOGADA → ADJUDICADA.
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Gavel, Plus, ScrollText, Trash2, XCircle } from "lucide-react";
import type { AtaLicitacao, Licitacao, ResultadoLance, StatusLicitacao } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

type LinhaItem = { descricao: string; quantidade: string; valorEstimado: string };
const linhaItemVazia = (): LinhaItem => ({ descricao: "", quantidade: "", valorEstimado: "" });

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (v: string) => new Date(v + "T00:00:00").toLocaleDateString("pt-BR");

const ROTULO_STATUS: Record<StatusLicitacao, { texto: string; className: string }> = {
  RASCUNHO: { texto: "Rascunho", className: "bg-muted text-muted-foreground border-border" },
  EM_SESSAO: { texto: "Em sessão", className: "bg-chart-4/15 text-chart-4 border-chart-4/30" },
  ENCERRADA: { texto: "Encerrada", className: "bg-chart-3/15 text-chart-3 border-chart-3/30" },
  HOMOLOGADA: { texto: "Homologada", className: "bg-chart-2/15 text-chart-2 border-chart-2/30" },
  ADJUDICADA: { texto: "Adjudicada", className: "bg-chart-1/15 text-chart-1 border-chart-1/30" },
  CANCELADA: { texto: "Cancelada", className: "bg-destructive/15 text-destructive border-destructive/30" },
};

export default function LicitacaoPage() {
  const [licitacoes, setLicitacoes] = useState<Licitacao[]>([]);
  const [selecionada, setSelecionada] = useState<Licitacao>();
  const [ata, setAta] = useState<AtaLicitacao>();

  const [formLicitacao, setFormLicitacao] = useState({ numero: "", objeto: "", modalidade: "Pregão Eletrônico", dataAbertura: "" });
  const [itensLicitacao, setItensLicitacao] = useState<LinhaItem[]>([linhaItemVazia()]);
  const [enviandoLicitacao, setEnviandoLicitacao] = useState(false);
  const [erroLicitacao, setErroLicitacao] = useState<string>();

  function atualizarItem(idx: number, campo: keyof LinhaItem, valor: string) {
    setItensLicitacao((atual) => atual.map((linha, i) => (i === idx ? { ...linha, [campo]: valor } : linha)));
  }
  function adicionarItem() {
    setItensLicitacao((atual) => [...atual, linhaItemVazia()]);
  }
  function removerItem(idx: number) {
    setItensLicitacao((atual) => (atual.length === 1 ? atual : atual.filter((_, i) => i !== idx)));
  }

  const [formLance, setFormLance] = useState({ itemId: "", fornecedor: "", valor: "" });
  const [enviandoLance, setEnviandoLance] = useState(false);
  const [erroLance, setErroLance] = useState<string>();
  const [ultimoLance, setUltimoLance] = useState<ResultadoLance>();

  const [transicionando, setTransicionando] = useState(false);
  const [erroTransicao, setErroTransicao] = useState<string>();
  const [gerandoAta, setGerandoAta] = useState(false);

  async function carregarLicitacoes() {
    try {
      const r = await fetch("/api/licitacao");
      const j = await r.json();
      if (j.ok) setLicitacoes(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarLicitacoes(); }, []);

  function selecionar(l: Licitacao) {
    setSelecionada(l);
    setAta(undefined);
    setUltimoLance(undefined);
    setErroTransicao(undefined);
  }

  async function cadastrarLicitacao() {
    setErroLicitacao(undefined);
    setEnviandoLicitacao(true);
    try {
      const itens = itensLicitacao
        .filter((linha) => linha.descricao.trim())
        .map((linha) => ({
          descricao: linha.descricao.trim(),
          quantidade: Number(linha.quantidade.replace(",", ".")),
          valorEstimado: Number(linha.valorEstimado.replace(",", ".")),
        }));
      const r = await fetch("/api/licitacao", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...formLicitacao, itens }),
      });
      const j = await r.json();
      if (!j.ok) setErroLicitacao(j.error?.mensagem);
      else {
        setFormLicitacao({ numero: "", objeto: "", modalidade: "Pregão Eletrônico", dataAbertura: "" });
        setItensLicitacao([linhaItemVazia()]);
        await carregarLicitacoes();
      }
    } catch {
      setErroLicitacao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoLicitacao(false); }
  }

  async function transicionar(acao: "abrir-sessao" | "encerrar-sessao" | "homologar" | "adjudicar") {
    if (!selecionada) return;
    setErroTransicao(undefined);
    setTransicionando(true);
    try {
      const r = await fetch(`/api/licitacao/${encodeURIComponent(selecionada.numero)}/${acao}`, { method: "POST" });
      const j = await r.json();
      if (!j.ok) setErroTransicao(j.error?.mensagem);
      else {
        setSelecionada(j.data);
        await carregarLicitacoes();
      }
    } catch {
      setErroTransicao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setTransicionando(false); }
  }

  async function darLance() {
    if (!selecionada) return;
    setErroLance(undefined);
    setEnviandoLance(true);
    try {
      const r = await fetch(`/api/licitacao/${encodeURIComponent(selecionada.numero)}/lances`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: formLance.itemId,
          fornecedor: formLance.fornecedor,
          valor: Number(String(formLance.valor).replace(",", ".")),
        }),
      });
      const j = await r.json();
      if (!j.ok) setErroLance(j.error?.mensagem);
      else {
        setUltimoLance(j.data);
        setFormLance({ ...formLance, valor: "" });
      }
    } catch {
      setErroLance("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoLance(false); }
  }

  async function gerarAta() {
    if (!selecionada) return;
    setGerandoAta(true);
    try {
      const r = await fetch(`/api/licitacao/${encodeURIComponent(selecionada.numero)}/ata`);
      const j = await r.json();
      if (j.ok) setAta(j.data);
    } catch { /* API fora do ar */ }
    finally { setGerandoAta(false); }
  }

  const totalLicitacoes = licitacoes.length;
  const emSessao = licitacoes.filter((l) => l.status === "EM_SESSAO").length;
  const adjudicadas = licitacoes.filter((l) => l.status === "ADJUDICADA").length;

  const kpis = [
    { label: "Licitações cadastradas", valor: String(totalLicitacoes), icon: ScrollText },
    { label: "Em sessão de lances", valor: String(emSessao), icon: Gavel },
    { label: "Adjudicadas", valor: String(adjudicadas), icon: CheckCircle2 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-5/15 text-chart-5">
          <Gavel className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Escopo ampliado · R43</p>
          <h1 className="text-2xl font-semibold tracking-tight">Licitação e pregão eletrônico interno</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            O órgão conduzindo sua própria licitação: edital com itens, sessão de lances (só aceita{" "}
            <strong className="text-foreground">lance menor</strong> que o vigente do item), ata, homologação e adjudicação.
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

      {/* Licitações cadastradas */}
      <Card>
        <CardHeader>
          <CardTitle>Licitações cadastradas</CardTitle>
          <CardDescription>Clique numa linha para conduzir a sessão de lances e ver o detalhe.</CardDescription>
        </CardHeader>
        <CardContent>
          {licitacoes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhuma licitação ainda — use <strong className="text-foreground">Cadastrar licitação</strong> mais abaixo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Número</TableHead>
                  <TableHead>Objeto</TableHead>
                  <TableHead>Abertura</TableHead>
                  <TableHead>Itens</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {licitacoes.map((l) => (
                  <TableRow key={l.id} onClick={() => selecionar(l)} className={cn("cursor-pointer", selecionada?.id === l.id && "bg-accent/50")}>
                    <TableCell className="font-mono text-xs">{l.numero}</TableCell>
                    <TableCell>{l.objeto}</TableCell>
                    <TableCell className="font-mono text-xs">{dataBr(l.dataAbertura)}</TableCell>
                    <TableCell>{l.itens.length}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={ROTULO_STATUS[l.status].className}>{ROTULO_STATUS[l.status].texto}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Detalhe da licitação selecionada — workflow */}
      {selecionada && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle>{selecionada.numero} — {selecionada.objeto}</CardTitle>
                <CardDescription>{selecionada.modalidade} · abertura em {dataBr(selecionada.dataAbertura)}</CardDescription>
              </div>
              <Badge variant="outline" className={ROTULO_STATUS[selecionada.status].className}>{ROTULO_STATUS[selecionada.status].texto}</Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead className="text-right">Quantidade</TableHead>
                  <TableHead className="text-right">Valor estimado</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {selecionada.itens.map((i, idx) => (
                  <TableRow key={i.id}>
                    <TableCell className="font-mono text-xs">{idx + 1}</TableCell>
                    <TableCell>{i.descricao}</TableCell>
                    <TableCell className="text-right font-mono">{i.quantidade}</TableCell>
                    <TableCell className="text-right font-mono">{brl(i.valorEstimado)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={transicionando || selecionada.status !== "RASCUNHO"} onClick={() => transicionar("abrir-sessao")}>
                Abrir sessão
              </Button>
              <Button size="sm" variant="outline" disabled={transicionando || selecionada.status !== "EM_SESSAO"} onClick={() => transicionar("encerrar-sessao")}>
                Encerrar sessão
              </Button>
              <Button size="sm" variant="outline" disabled={transicionando || selecionada.status !== "ENCERRADA"} onClick={() => transicionar("homologar")}>
                Homologar
              </Button>
              <Button size="sm" variant="outline" disabled={transicionando || selecionada.status !== "HOMOLOGADA"} onClick={() => transicionar("adjudicar")}>
                Adjudicar
              </Button>
              <Button size="sm" variant="outline" disabled={gerandoAta} onClick={gerarAta}>
                {gerandoAta ? "Gerando..." : "Gerar ata"}
              </Button>
            </div>
            {erroTransicao && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{erroTransicao}</AlertDescription>
              </Alert>
            )}

            {/* Sessão de lances */}
            {selecionada.status === "EM_SESSAO" && (
              <div className="space-y-3 border-t pt-4">
                <h3 className="text-sm font-medium">Dar lance</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Select value={formLance.itemId} onValueChange={(v) => setFormLance({ ...formLance, itemId: v })}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="Item..." /></SelectTrigger>
                    <SelectContent>
                      {selecionada.itens.map((i) => <SelectItem key={i.id} value={i.id}>{i.descricao}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Input placeholder="Fornecedor" value={formLance.fornecedor} onChange={(e) => setFormLance({ ...formLance, fornecedor: e.target.value })} />
                  <Input placeholder="Valor (R$)" value={formLance.valor} onChange={(e) => setFormLance({ ...formLance, valor: e.target.value })} />
                </div>
                <Button size="sm" onClick={darLance} disabled={enviandoLance || !formLance.itemId || !formLance.fornecedor || !formLance.valor}>
                  {enviandoLance ? "Enviando..." : "Dar lance"}
                </Button>
                {erroLance && (
                  <Alert variant="destructive">
                    <AlertCircle />
                    <AlertDescription>{erroLance}</AlertDescription>
                  </Alert>
                )}
                {ultimoLance && (
                  <Alert className={ultimoLance.aceito ? "border-chart-2/30 bg-chart-2/10" : "border-destructive/30 bg-destructive/10"}>
                    {ultimoLance.aceito ? <CheckCircle2 className="text-chart-2" /> : <XCircle className="text-destructive" />}
                    <AlertTitle className={ultimoLance.aceito ? "text-chart-2" : "text-destructive"}>
                      {ultimoLance.aceito ? "Lance aceito" : "Lance rejeitado"}
                    </AlertTitle>
                    <AlertDescription className={ultimoLance.aceito ? "text-chart-2" : "text-destructive"}>{ultimoLance.motivo}</AlertDescription>
                  </Alert>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Ata */}
      {ata && (
        <Card>
          <CardHeader>
            <CardTitle>Ata da licitação — {ata.licitacao.numero}</CardTitle>
            <CardDescription>Gerada em {new Date(ata.geradaEm).toLocaleString("pt-BR")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary" className="px-3 py-1.5 text-xs font-normal">
                <span className="text-muted-foreground">Estimado:</span>&nbsp;<strong className="font-mono">{brl(ata.valorTotalEstimado)}</strong>
              </Badge>
              <Badge variant="secondary" className="px-3 py-1.5 text-xs font-normal">
                <span className="text-muted-foreground">Arrematado:</span>&nbsp;<strong className="font-mono">{brl(ata.valorTotalArrematado)}</strong>
              </Badge>
              <Badge variant="secondary" className={cn("px-3 py-1.5 text-xs font-normal", ata.economiaGerada > 0 ? "text-chart-2" : "text-muted-foreground")}>
                <span className="text-muted-foreground">Economia:</span>&nbsp;<strong className="font-mono">{brl(ata.economiaGerada)}</strong>
              </Badge>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Vencedor</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Lances recebidos</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ata.itensComLances.map((ic) => (
                  <TableRow key={ic.item.id}>
                    <TableCell>{ic.item.descricao}</TableCell>
                    <TableCell>{ic.vencedor ? ic.vencedor.fornecedor : <span className="text-muted-foreground">sem lance</span>}</TableCell>
                    <TableCell className="text-right font-mono">{ic.vencedor ? brl(ic.vencedor.valor) : "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{ic.lances.length}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Ações — cadastrar licitação */}
      <Card>
        <CardHeader>
          <CardTitle>Cadastrar licitação</CardTitle>
          <CardDescription>Preencha os dados gerais e a lista de itens do edital.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Número</Label>
              <Input placeholder="PE-2026-001" value={formLicitacao.numero} onChange={(e) => setFormLicitacao({ ...formLicitacao, numero: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Objeto</Label>
              <Input placeholder="Aquisição de material de escritório" value={formLicitacao.objeto} onChange={(e) => setFormLicitacao({ ...formLicitacao, objeto: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Data de abertura</Label>
              <Input placeholder="2026-08-01" value={formLicitacao.dataAbertura} onChange={(e) => setFormLicitacao({ ...formLicitacao, dataAbertura: e.target.value })} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Itens</Label>
            <div className="space-y-2">
              {itensLicitacao.map((linha, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_120px_160px_auto] items-center">
                  <Input
                    placeholder="Descrição (ex.: Papel A4)"
                    value={linha.descricao}
                    onChange={(e) => atualizarItem(idx, "descricao", e.target.value)}
                  />
                  <Input
                    placeholder="Quantidade"
                    inputMode="decimal"
                    value={linha.quantidade}
                    onChange={(e) => atualizarItem(idx, "quantidade", e.target.value)}
                  />
                  <Input
                    placeholder="Valor estimado (R$)"
                    inputMode="decimal"
                    value={linha.valorEstimado}
                    onChange={(e) => atualizarItem(idx, "valorEstimado", e.target.value)}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    disabled={itensLicitacao.length === 1}
                    onClick={() => removerItem(idx)}
                    aria-label="Remover item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            <Button type="button" size="sm" variant="outline" onClick={adicionarItem}>
              <Plus className="h-4 w-4" /> Adicionar item
            </Button>
          </div>

          <Button
            onClick={cadastrarLicitacao}
            disabled={
              enviandoLicitacao ||
              !formLicitacao.numero ||
              !formLicitacao.objeto ||
              !formLicitacao.dataAbertura ||
              !itensLicitacao.some((i) => i.descricao.trim() && i.quantidade && i.valorEstimado)
            }
          >
            {enviandoLicitacao ? "Gravando..." : "Cadastrar"}
          </Button>
          {erroLicitacao && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao cadastrar</AlertTitle>
              <AlertDescription>{erroLicitacao}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
