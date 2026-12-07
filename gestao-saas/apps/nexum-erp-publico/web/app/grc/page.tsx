"use client";
// R52 — GRC (governança, riscos e compliance) como módulo dedicado (escopo ampliado, R43+):
// une o portal do fornecedor (R21 — cadastro + envio de NF/CND, habilitação calculada a
// partir da validade da CND) com a trilha de auditoria transversal (R34 — audit_log já é
// gravado por TODO módulo do sistema desde a fundação; aqui só ganha uma tela de consulta).
// R40/R41 (segregação de ambiente Homolog×Produção) ficam em BACKLOG — são decisão de
// infraestrutura, mesma natureza do R35 (SSO), já deferido antes.
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Clock, FileText, Search, ShieldCheck, XCircle } from "lucide-react";
import type { EventoAuditoria, Fornecedor, TipoDocumentoFornecedor } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const dataBr = (v: string | null) => (v ? new Date(v + "T00:00:00").toLocaleDateString("pt-BR") : "—");

const ROTULO_STATUS: Record<Fornecedor["status"], { texto: string; className: string }> = {
  HABILITADO: { texto: "Habilitado", className: "bg-chart-2/15 text-chart-2 border-chart-2/30" },
  PENDENTE: { texto: "Pendente", className: "bg-chart-4/15 text-chart-4 border-chart-4/30" },
  INABILITADO: { texto: "Inabilitado", className: "bg-destructive/15 text-destructive border-destructive/30" },
};

const ROTULO_TIPO_DOC: Record<TipoDocumentoFornecedor, string> = { NF: "Nota Fiscal", CND: "CND" };

export default function GrcPage() {
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [eventos, setEventos] = useState<EventoAuditoria[]>([]);
  const [trilhaRecolhida, setTrilhaRecolhida] = useState(false);
  const [linhasExpandidas, setLinhasExpandidas] = useState<Set<number>>(new Set());

  const [formFornecedor, setFormFornecedor] = useState({ nome: "", cnpj: "" });
  const [enviandoFornecedor, setEnviandoFornecedor] = useState(false);
  const [erroFornecedor, setErroFornecedor] = useState<string>();

  const [enviandoDocParaId, setEnviandoDocParaId] = useState<string>();
  const [formDoc, setFormDoc] = useState({ tipo: "" as TipoDocumentoFornecedor | "", referencia: "", dataValidade: "" });
  const [enviandoDoc, setEnviandoDoc] = useState(false);
  const [erroDoc, setErroDoc] = useState<string>();

  const [filtroAuditoria, setFiltroAuditoria] = useState({ entidade: "", entidadeId: "" });
  const [buscandoAuditoria, setBuscandoAuditoria] = useState(false);

  async function carregarFornecedores() {
    try {
      const r = await fetch("/api/grc/fornecedores");
      const j = await r.json();
      if (j.ok) setFornecedores(j.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  async function carregarAuditoria() {
    setBuscandoAuditoria(true);
    try {
      const params = new URLSearchParams();
      if (filtroAuditoria.entidade) params.set("entidade", filtroAuditoria.entidade);
      if (filtroAuditoria.entidadeId) params.set("entidadeId", filtroAuditoria.entidadeId);
      const r = await fetch(`/api/grc/auditoria?${params.toString()}`);
      const j = await r.json();
      if (j.ok) setEventos(j.data);
    } catch { /* API fora do ar */ }
    finally { setBuscandoAuditoria(false); }
  }

  useEffect(() => { carregarFornecedores(); carregarAuditoria(); }, []);

  async function cadastrarFornecedor() {
    setErroFornecedor(undefined);
    setEnviandoFornecedor(true);
    try {
      const r = await fetch("/api/grc/fornecedores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formFornecedor),
      });
      const j = await r.json();
      if (!j.ok) setErroFornecedor(j.error?.mensagem);
      else {
        setFormFornecedor({ nome: "", cnpj: "" });
        await carregarFornecedores();
      }
    } catch {
      setErroFornecedor("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoFornecedor(false); }
  }

  function abrirEnvioDoc(fornecedorId: string) {
    setEnviandoDocParaId(fornecedorId);
    setFormDoc({ tipo: "", referencia: "", dataValidade: "" });
    setErroDoc(undefined);
  }

  async function enviarDocumento(fornecedorId: string) {
    if (!formDoc.tipo) return;
    setErroDoc(undefined);
    setEnviandoDoc(true);
    try {
      const r = await fetch(`/api/grc/fornecedores/${fornecedorId}/documentos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipo: formDoc.tipo, referencia: formDoc.referencia, dataValidade: formDoc.dataValidade || null }),
      });
      const j = await r.json();
      if (!j.ok) setErroDoc(j.error?.mensagem);
      else {
        setEnviandoDocParaId(undefined);
        await carregarFornecedores();
      }
    } catch {
      setErroDoc("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoDoc(false); }
  }

  const habilitados = fornecedores.filter((f) => f.status === "HABILITADO").length;
  const pendentes = fornecedores.filter((f) => f.status === "PENDENTE").length;
  const inabilitados = fornecedores.filter((f) => f.status === "INABILITADO").length;

  const kpis = [
    { label: "Fornecedores cadastrados", valor: String(fornecedores.length), icon: ShieldCheck },
    { label: "Habilitados", valor: String(habilitados), icon: CheckCircle2 },
    { label: "Pendentes", valor: String(pendentes), icon: Clock },
    { label: "Inabilitados", valor: String(inabilitados), icon: XCircle },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-4/15 text-chart-4">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Escopo ampliado · R52</p>
          <h1 className="text-2xl font-semibold tracking-tight">GRC — governança, riscos e compliance</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Portal do fornecedor (R21) e trilha de auditoria (R34) numa mesma tela. Habilitação calculada
            automaticamente: exige uma <strong className="text-foreground">CND com validade em dia</strong> — NF
            enviada sozinha não habilita.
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

      {/* Fornecedores */}
      <Card>
        <CardHeader>
          <CardTitle>Fornecedores</CardTitle>
          <CardDescription>Clique em Enviar documento para anexar uma NF ou CND.</CardDescription>
        </CardHeader>
        <CardContent>
          {fornecedores.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum fornecedor ainda — use <strong className="text-foreground">Cadastrar fornecedor</strong> mais abaixo.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>CNPJ</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Documentos</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {fornecedores.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell>{f.nome}</TableCell>
                    <TableCell className="font-mono text-xs">{f.cnpj}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={ROTULO_STATUS[f.status].className}>{ROTULO_STATUS[f.status].texto}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {f.documentos.length === 0
                        ? "nenhum"
                        : f.documentos.map((d) => `${ROTULO_TIPO_DOC[d.tipo]}${d.dataValidade ? " (val. " + dataBr(d.dataValidade) + ")" : ""}`).join(", ")}
                    </TableCell>
                    <TableCell>
                      <Button size="sm" variant="outline" onClick={() => abrirEnvioDoc(f.id)}>Enviar documento</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {enviandoDocParaId && (
            <div className="mt-4 space-y-3 rounded-lg border p-4">
              <h3 className="text-sm font-medium">Enviar documento</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Tipo</Label>
                  <Select value={formDoc.tipo} onValueChange={(v) => setFormDoc({ ...formDoc, tipo: v as TipoDocumentoFornecedor })}>
                    <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NF">Nota Fiscal</SelectItem>
                      <SelectItem value="CND">CND (Certidão Negativa de Débitos)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Referência (nº do documento ou URL)</Label>
                  <Input placeholder="Ex.: NF-2026-0001" value={formDoc.referencia} onChange={(e) => setFormDoc({ ...formDoc, referencia: e.target.value })} />
                </div>
                {formDoc.tipo === "CND" && (
                  <div className="space-y-1.5">
                    <Label>Data de validade</Label>
                    <Input type="date" value={formDoc.dataValidade} onChange={(e) => setFormDoc({ ...formDoc, dataValidade: e.target.value })} />
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={enviandoDoc || !formDoc.tipo || !formDoc.referencia || (formDoc.tipo === "CND" && !formDoc.dataValidade)}
                  onClick={() => enviarDocumento(enviandoDocParaId)}
                >
                  {enviandoDoc ? "Enviando..." : "Enviar"}
                </Button>
                <Button size="sm" variant="ghost" disabled={enviandoDoc} onClick={() => setEnviandoDocParaId(undefined)}>Cancelar</Button>
              </div>
              {erroDoc && (
                <Alert variant="destructive">
                  <AlertCircle />
                  <AlertTitle>Falha ao enviar</AlertTitle>
                  <AlertDescription>{erroDoc}</AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Trilha de auditoria */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <CardTitle>Trilha de auditoria</CardTitle>
              <CardDescription>Consulta ao audit_log, já gravado por todo módulo do sistema — filtre por entidade e/ou id.</CardDescription>
            </div>
            {eventos.length > 0 && (
              <Button size="sm" variant="ghost" onClick={() => setTrilhaRecolhida((v) => !v)}>
                {trilhaRecolhida ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
                {trilhaRecolhida ? `Expandir (${eventos.length})` : "Recolher"}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              placeholder="Entidade (ex.: contrato, licitacao, fornecedor)"
              value={filtroAuditoria.entidade}
              onChange={(e) => setFiltroAuditoria({ ...filtroAuditoria, entidade: e.target.value })}
            />
            <Input
              placeholder="ID da entidade (opcional)"
              value={filtroAuditoria.entidadeId}
              onChange={(e) => setFiltroAuditoria({ ...filtroAuditoria, entidadeId: e.target.value })}
            />
            <Button size="sm" variant="outline" onClick={carregarAuditoria} disabled={buscandoAuditoria}>
              <Search className="h-4 w-4" /> {buscandoAuditoria ? "Buscando..." : "Buscar"}
            </Button>
          </div>
          {eventos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum evento encontrado para o filtro atual.</p>
          ) : trilhaRecolhida ? null : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Quando</TableHead>
                  <TableHead>Ação</TableHead>
                  <TableHead>Entidade</TableHead>
                  <TableHead>ID</TableHead>
                  <TableHead>Depois</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {eventos.map((ev) => {
                  const expandida = linhasExpandidas.has(ev.id);
                  return (
                    <TableRow
                      key={ev.id}
                      className="cursor-pointer"
                      onClick={() =>
                        setLinhasExpandidas((atual) => {
                          const novo = new Set(atual);
                          if (novo.has(ev.id)) novo.delete(ev.id);
                          else novo.add(ev.id);
                          return novo;
                        })
                      }
                    >
                      <TableCell className="text-xs font-mono">{new Date(ev.ocorridoEm).toLocaleString("pt-BR")}</TableCell>
                      <TableCell><Badge variant="secondary" className="text-[10px]">{ev.acao}</Badge></TableCell>
                      <TableCell className="text-xs">{ev.entidade}</TableCell>
                      <TableCell className="text-xs font-mono max-w-[120px] truncate">{ev.entidadeId ?? "—"}</TableCell>
                      <TableCell className={cn("text-xs text-muted-foreground font-mono", expandida ? "whitespace-pre-wrap break-all" : "max-w-xs truncate")}>
                        {ev.depois ? (expandida ? JSON.stringify(ev.depois, null, 2) : JSON.stringify(ev.depois)) : "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Cadastrar fornecedor */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Cadastrar fornecedor</CardTitle>
              <CardDescription>Nasce PENDENTE — envie uma CND válida para habilitar.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Nome</Label>
              <Input placeholder="Ex.: Fornecedora ABC Ltda" value={formFornecedor.nome} onChange={(e) => setFormFornecedor({ ...formFornecedor, nome: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>CNPJ</Label>
              <Input placeholder="00.000.000/0001-00" value={formFornecedor.cnpj} onChange={(e) => setFormFornecedor({ ...formFornecedor, cnpj: e.target.value })} />
            </div>
          </div>
          <Button onClick={cadastrarFornecedor} disabled={enviandoFornecedor || !formFornecedor.nome || !formFornecedor.cnpj}>
            {enviandoFornecedor ? "Gravando..." : "Cadastrar"}
          </Button>
          {erroFornecedor && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao cadastrar</AlertTitle>
              <AlertDescription>{erroFornecedor}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
