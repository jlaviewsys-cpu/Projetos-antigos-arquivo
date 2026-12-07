"use client";
// R51 — Motor de integrações plugável (escopo ampliado, R43+): hoje eSocial/SIAFEM/banco
// são adapters hard-coded dentro de integrations/. Este motor é genérico — um "conector" é
// cadastrado com dado arbitrário (nome, tipo, configuração) e executado sempre pela MESMA
// rota/tela, independente do tipo. Dois drivers hoje: SIMULADO (determinístico, testável) e
// HTTP_WEBHOOK (chamada real ao endpoint configurado). Novo tipo = novo case no motor, não
// nova tela.
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Play, Plug, XCircle } from "lucide-react";
import type { ConectorDefinicao, ExecucaoConector, TipoConector } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

const ROTULO_TIPO: Record<TipoConector, string> = { HTTP_WEBHOOK: "HTTP Webhook", SIMULADO: "Simulado" };

export default function IntegracoesPage() {
  const [conectores, setConectores] = useState<ConectorDefinicao[]>([]);
  const [execucoes, setExecucoes] = useState<ExecucaoConector[]>([]);

  const [formConector, setFormConector] = useState({ nome: "", tipo: "" as TipoConector | "", url: "", taxaSucesso: "0.8" });
  const [enviandoConector, setEnviandoConector] = useState(false);
  const [erroConector, setErroConector] = useState<string>();

  const [executandoId, setExecutandoId] = useState<string>();
  const [payloadExecucao, setPayloadExecucao] = useState('{\n  "protocolo": "ABC-123",\n  "valor": 1500\n}');
  const [enviandoExecucao, setEnviandoExecucao] = useState(false);
  const [erroExecucao, setErroExecucao] = useState<string>();

  async function carregarConectores() {
    try {
      const r = await fetch("/api/integracoes/conectores");
      const j = await r.json();
      if (j.ok) setConectores(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  async function carregarExecucoes() {
    try {
      const r = await fetch("/api/integracoes/execucoes");
      const j = await r.json();
      if (j.ok) setExecucoes(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarConectores(); carregarExecucoes(); }, []);

  async function criarConector() {
    if (!formConector.tipo) return;
    setErroConector(undefined);
    setEnviandoConector(true);
    try {
      const configuracao =
        formConector.tipo === "HTTP_WEBHOOK" ? { url: formConector.url } : { taxaSucesso: Number(formConector.taxaSucesso.replace(",", ".")) };
      const r = await fetch("/api/integracoes/conectores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: formConector.nome, tipo: formConector.tipo, configuracao }),
      });
      const j = await r.json();
      if (!j.ok) setErroConector(j.error?.mensagem);
      else {
        setFormConector({ nome: "", tipo: "", url: "", taxaSucesso: "0.8" });
        await carregarConectores();
      }
    } catch {
      setErroConector("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoConector(false); }
  }

  function abrirExecucao(id: string) {
    setExecutandoId(id);
    setErroExecucao(undefined);
  }

  async function executar(id: string) {
    setErroExecucao(undefined);
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(payloadExecucao);
    } catch {
      setErroExecucao("Payload não é um JSON válido.");
      return;
    }
    setEnviandoExecucao(true);
    try {
      const r = await fetch(`/api/integracoes/conectores/${id}/executar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload }),
      });
      const j = await r.json();
      if (!j.ok) setErroExecucao(j.error?.mensagem);
      else {
        setExecutandoId(undefined);
        await carregarExecucoes();
      }
    } catch {
      setErroExecucao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoExecucao(false); }
  }

  const sucesso = execucoes.filter((e) => e.status === "SUCESSO").length;
  const falha = execucoes.filter((e) => e.status === "FALHA").length;

  const kpis = [
    { label: "Conectores cadastrados", valor: String(conectores.length), icon: Plug },
    { label: "Execuções totais", valor: String(execucoes.length), icon: Play },
    { label: "Sucesso", valor: String(sucesso), icon: CheckCircle2 },
    { label: "Falha", valor: String(falha), icon: XCircle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
          <Plug className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Escopo ampliado · R51</p>
          <h1 className="text-2xl font-semibold tracking-tight">Motor de integrações plugável</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Cadastre um conector (tipo <strong className="text-foreground">HTTP Webhook</strong> ou{" "}
            <strong className="text-foreground">Simulado</strong>) e execute com um payload arbitrário — a mesma
            tela funciona para qualquer tipo; adicionar um novo tipo não exige nova tela.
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

      {/* Conectores */}
      <Card>
        <CardHeader>
          <CardTitle>Conectores</CardTitle>
          <CardDescription>Clique em Executar para enviar um payload arbitrário através do conector.</CardDescription>
        </CardHeader>
        <CardContent>
          {conectores.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum conector ainda — use <strong className="text-foreground">Cadastrar conector</strong> mais abaixo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Configuração</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {conectores.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>{c.nome}</TableCell>
                    <TableCell><Badge variant="secondary" className="font-mono text-[10px]">{ROTULO_TIPO[c.tipo]}</Badge></TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono">{JSON.stringify(c.configuracao)}</TableCell>
                    <TableCell>
                      <Button size="sm" variant="outline" onClick={() => abrirExecucao(c.id)}>Executar</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {executandoId && (
            <div className="mt-4 space-y-3 rounded-lg border p-4">
              <h3 className="text-sm font-medium">Executar conector — payload (JSON)</h3>
              <Textarea rows={5} value={payloadExecucao} onChange={(e) => setPayloadExecucao(e.target.value)} />
              <div className="flex gap-2">
                <Button size="sm" disabled={enviandoExecucao} onClick={() => executar(executandoId)}>
                  {enviandoExecucao ? "Executando..." : "Executar"}
                </Button>
                <Button size="sm" variant="ghost" disabled={enviandoExecucao} onClick={() => setExecutandoId(undefined)}>Cancelar</Button>
              </div>
              {erroExecucao && (
                <Alert variant="destructive">
                  <AlertCircle />
                  <AlertTitle>Falha ao executar</AlertTitle>
                  <AlertDescription>{erroExecucao}</AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Execuções recentes */}
      <Card>
        <CardHeader>
          <CardTitle>Execuções recentes</CardTitle>
          <CardDescription>Histórico de chamadas, com o payload enviado e a resposta do driver.</CardDescription>
        </CardHeader>
        <CardContent>
          {execucoes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma execução ainda.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Conector</TableHead>
                  <TableHead>Payload</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Resposta</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {execucoes.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>{e.conector.nome}</TableCell>
                    <TableCell className="text-xs text-muted-foreground font-mono max-w-[200px] truncate">{JSON.stringify(e.payloadEnviado)}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={e.status === "SUCESSO" ? "bg-chart-2/15 text-chart-2 border-chart-2/30" : "bg-destructive/15 text-destructive border-destructive/30"}
                      >
                        {e.status === "SUCESSO" ? "Sucesso" : "Falha"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xs truncate">{e.resposta}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Cadastrar conector */}
      <Card>
        <CardHeader>
          <CardTitle>Cadastrar conector</CardTitle>
          <CardDescription>Escolha o tipo — o formulário se ajusta à configuração exigida por ele.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Nome</Label>
              <Input placeholder="Ex.: Webhook do TCE" value={formConector.nome} onChange={(e) => setFormConector({ ...formConector, nome: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Tipo</Label>
              <Select value={formConector.tipo} onValueChange={(v) => setFormConector({ ...formConector, tipo: v as TipoConector })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(ROTULO_TIPO) as TipoConector[]).map((t) => <SelectItem key={t} value={t}>{ROTULO_TIPO[t]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {formConector.tipo === "HTTP_WEBHOOK" && (
            <div className="space-y-1.5">
              <Label>URL do endpoint</Label>
              <Input placeholder="https://exemplo.gov.br/webhook" value={formConector.url} onChange={(e) => setFormConector({ ...formConector, url: e.target.value })} />
            </div>
          )}
          {formConector.tipo === "SIMULADO" && (
            <div className="space-y-1.5">
              <Label>Taxa de sucesso (0 a 1)</Label>
              <Input placeholder="0.8" value={formConector.taxaSucesso} onChange={(e) => setFormConector({ ...formConector, taxaSucesso: e.target.value })} />
            </div>
          )}

          <Button
            onClick={criarConector}
            disabled={
              enviandoConector ||
              !formConector.nome ||
              !formConector.tipo ||
              (formConector.tipo === "HTTP_WEBHOOK" ? !formConector.url : !formConector.taxaSucesso)
            }
          >
            {enviandoConector ? "Gravando..." : "Cadastrar"}
          </Button>
          {erroConector && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao cadastrar</AlertTitle>
              <AlertDescription>{erroConector}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
