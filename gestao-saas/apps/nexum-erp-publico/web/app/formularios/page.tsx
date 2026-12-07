"use client";
// R39 — Form builder genérico: monte um formulário com campos arbitrários e publique para
// uso imediato — a mesma definição é renderizada dinamicamente para responder (cláusula 5.5).
import { useEffect, useState } from "react";
import { AlertCircle, ClipboardList, Plus, Trash2 } from "lucide-react";
import type { CampoFormulario, FormularioPublicado, RespostaFormulario, TipoCampoFormulario } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const ROTULO_TIPO: Record<TipoCampoFormulario, string> = { TEXTO: "Texto", NUMERO: "Número", DATA: "Data", SELECAO: "Seleção" };
const dataBr = (v: string) => new Date(v).toLocaleString("pt-BR");

interface CampoRascunho extends Omit<CampoFormulario, "id"> {
  opcoesTexto: string; // opções separadas por vírgula, só na edição
}
const CAMPO_VAZIO: CampoRascunho = { rotulo: "", tipo: "TEXTO", obrigatorio: false, opcoesTexto: "" };

export default function FormulariosPage() {
  const [formularios, setFormularios] = useState<FormularioPublicado[]>([]);
  const [titulo, setTitulo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [campos, setCampos] = useState<CampoRascunho[]>([{ ...CAMPO_VAZIO }]);
  const [publicando, setPublicando] = useState(false);
  const [erroPublicar, setErroPublicar] = useState<string>();

  const [formularioSelecionado, setFormularioSelecionado] = useState<FormularioPublicado>();
  const [respostasTeste, setRespostasTeste] = useState<Record<string, string>>({});
  const [respostas, setRespostas] = useState<RespostaFormulario[]>([]);
  const [enviandoResposta, setEnviandoResposta] = useState(false);
  const [erroResposta, setErroResposta] = useState<string>();

  async function carregarFormularios() {
    try {
      const r = await fetch("/api/formularios").then((r) => r.json());
      if (r.ok) setFormularios(r.data);
    } catch { /* API fora do ar */ }
  }

  useEffect(() => { carregarFormularios(); }, []);

  async function carregarRespostas(formularioId: string) {
    try {
      const r = await fetch(`/api/formularios/${formularioId}/respostas`).then((r) => r.json());
      if (r.ok) setRespostas(r.data);
    } catch { /* API fora do ar */ }
  }

  function atualizarCampo(idx: number, mudanca: Partial<CampoRascunho>) {
    setCampos((atual) => atual.map((c, i) => (i === idx ? { ...c, ...mudanca } : c)));
  }
  function adicionarCampo() {
    setCampos((atual) => [...atual, { ...CAMPO_VAZIO }]);
  }
  function removerCampo(idx: number) {
    setCampos((atual) => (atual.length === 1 ? atual : atual.filter((_, i) => i !== idx)));
  }

  async function publicar() {
    setErroPublicar(undefined);
    setPublicando(true);
    try {
      const camposEnviados: CampoFormulario[] = campos
        .filter((c) => c.rotulo.trim())
        .map((c, i) => ({
          id: `c${i + 1}`,
          rotulo: c.rotulo.trim(),
          tipo: c.tipo,
          obrigatorio: c.obrigatorio,
          opcoes: c.tipo === "SELECAO" ? c.opcoesTexto.split(",").map((o) => o.trim()).filter(Boolean) : undefined,
        }));
      const r = await fetch("/api/formularios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ titulo, descricao, campos: camposEnviados }),
      });
      const j = await r.json();
      if (!j.ok) setErroPublicar(j.error?.mensagem);
      else {
        setTitulo("");
        setDescricao("");
        setCampos([{ ...CAMPO_VAZIO }]);
        await carregarFormularios();
      }
    } catch {
      setErroPublicar("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setPublicando(false); }
  }

  function selecionarParaResponder(f: FormularioPublicado) {
    setFormularioSelecionado(f);
    setRespostasTeste({});
    setErroResposta(undefined);
    carregarRespostas(f.id);
  }

  async function enviarResposta() {
    if (!formularioSelecionado) return;
    setErroResposta(undefined);
    setEnviandoResposta(true);
    try {
      const r = await fetch(`/api/formularios/${formularioSelecionado.id}/respostas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ respostas: respostasTeste }),
      });
      const j = await r.json();
      if (!j.ok) setErroResposta(j.error?.mensagem);
      else {
        setRespostasTeste({});
        await carregarRespostas(formularioSelecionado.id);
      }
    } catch {
      setErroResposta("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoResposta(false); }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-5/15 text-chart-5">
          <ClipboardList className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo · R39</p>
          <h1 className="text-2xl font-semibold tracking-tight">Formulários</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Monte um formulário com campos arbitrários e publique — ele fica disponível para
            resposta imediatamente, sem precisar de uma tela nova.
          </p>
        </div>
      </div>

      {formularios.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Formulários publicados</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {formularios.map((f) => (
              <Button key={f.id} size="sm" variant={formularioSelecionado?.id === f.id ? "default" : "outline"} onClick={() => selecionarParaResponder(f)}>
                {f.titulo} <Badge variant="secondary" className="ml-1 font-mono text-[10px]">{f.campos.length} campo(s)</Badge>
              </Button>
            ))}
          </CardContent>
        </Card>
      )}

      {formularioSelecionado && (
        <Card>
          <CardHeader>
            <CardTitle>{formularioSelecionado.titulo}</CardTitle>
            {formularioSelecionado.descricao && <CardDescription>{formularioSelecionado.descricao}</CardDescription>}
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {formularioSelecionado.campos.map((campo) => (
                <div key={campo.id} className="space-y-1.5">
                  <Label>{campo.rotulo}{campo.obrigatorio && <span className="text-destructive"> *</span>}</Label>
                  {campo.tipo === "SELECAO" ? (
                    <Select value={respostasTeste[campo.id] ?? ""} onValueChange={(v) => setRespostasTeste({ ...respostasTeste, [campo.id]: v })}>
                      <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                      <SelectContent>
                        {(campo.opcoes ?? []).map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      type={campo.tipo === "DATA" ? "date" : campo.tipo === "NUMERO" ? "number" : "text"}
                      value={respostasTeste[campo.id] ?? ""}
                      onChange={(e) => setRespostasTeste({ ...respostasTeste, [campo.id]: e.target.value })}
                    />
                  )}
                </div>
              ))}
            </div>
            <Button onClick={enviarResposta} disabled={enviandoResposta}>
              {enviandoResposta ? "Enviando..." : "Enviar resposta de teste"}
            </Button>
            {erroResposta && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertTitle>Resposta inválida</AlertTitle>
                <AlertDescription>{erroResposta}</AlertDescription>
              </Alert>
            )}

            {respostas.length > 0 && (
              <div className="space-y-2 border-t pt-4">
                <Label>Respostas recebidas ({respostas.length})</Label>
                <Table>
                  <TableHeader>
                    <TableRow>
                      {formularioSelecionado.campos.map((c) => <TableHead key={c.id}>{c.rotulo}</TableHead>)}
                      <TableHead>Enviada em</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {respostas.map((r) => (
                      <TableRow key={r.id}>
                        {formularioSelecionado.campos.map((c) => <TableCell key={c.id} className="text-xs">{r.respostas[c.id] ?? "—"}</TableCell>)}
                        <TableCell className="text-xs text-muted-foreground">{dataBr(r.criadoEm)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Montar formulário</CardTitle>
          <CardDescription>Adicione quantos campos precisar — publicar já deixa disponível para resposta.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Título</Label>
              <Input placeholder="Ex.: Pesquisa de satisfação" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição (opcional)</Label>
              <Input placeholder="Ex.: Avalie o atendimento recebido" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Campos</Label>
            {campos.map((campo, idx) => (
              <div key={idx} className="space-y-2 rounded-lg border p-3">
                <div className="grid gap-2 sm:grid-cols-[1fr_140px_auto_auto] items-center">
                  <Input placeholder={`Campo ${idx + 1} — ex.: Nome completo`} value={campo.rotulo} onChange={(e) => atualizarCampo(idx, { rotulo: e.target.value })} />
                  <Select value={campo.tipo} onValueChange={(v) => atualizarCampo(idx, { tipo: v as TipoCampoFormulario })}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(Object.keys(ROTULO_TIPO) as TipoCampoFormulario[]).map((t) => <SelectItem key={t} value={t}>{ROTULO_TIPO[t]}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <label className="flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground">
                    <input type="checkbox" className="h-4 w-4 rounded border-input" checked={campo.obrigatorio} onChange={(e) => atualizarCampo(idx, { obrigatorio: e.target.checked })} />
                    Obrigatório
                  </label>
                  <Button type="button" size="icon" variant="ghost" disabled={campos.length === 1} onClick={() => removerCampo(idx)} aria-label="Remover campo">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                {campo.tipo === "SELECAO" && (
                  <Input
                    placeholder="Opções separadas por vírgula — ex.: Manhã, Tarde, Noite"
                    value={campo.opcoesTexto}
                    onChange={(e) => atualizarCampo(idx, { opcoesTexto: e.target.value })}
                  />
                )}
              </div>
            ))}
            <Button type="button" size="sm" variant="outline" onClick={adicionarCampo}>
              <Plus className="h-4 w-4" /> Adicionar campo
            </Button>
          </div>

          <Button onClick={publicar} disabled={publicando || !titulo || !campos.some((c) => c.rotulo.trim())}>
            {publicando ? "Publicando..." : "Publicar formulário"}
          </Button>
          {erroPublicar && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao publicar</AlertTitle>
              <AlertDescription>{erroPublicar}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
