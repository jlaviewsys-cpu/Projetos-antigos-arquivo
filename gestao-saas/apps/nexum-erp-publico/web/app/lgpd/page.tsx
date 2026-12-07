"use client";
// R30 — LGPD: anonimização/exclusão lógica de um registro indicado. Os campos elegíveis por
// entidade vêm da allowlist do motor (CAMPOS_ANONIMIZAVEIS) — nunca um campo arbitrário.
import { useEffect, useState } from "react";
import { AlertCircle, ShieldAlert } from "lucide-react";
import type { EntidadeAnonimizavel, SolicitacaoAnonimizacao } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const ROTULO_ENTIDADE: Record<EntidadeAnonimizavel, string> = {
  empregado: "Empregado",
  dependente: "Dependente",
  beneficiario: "Beneficiário",
};
const dataBr = (v: string) => new Date(v).toLocaleString("pt-BR");

export default function LgpdPage() {
  const [campos, setCampos] = useState<Record<EntidadeAnonimizavel, string[]>>({ empregado: [], dependente: [], beneficiario: [] });
  const [execucoes, setExecucoes] = useState<SolicitacaoAnonimizacao[]>([]);

  const [entidade, setEntidade] = useState<EntidadeAnonimizavel | "">("");
  const [entidadeId, setEntidadeId] = useState("");
  const [camposSelecionados, setCamposSelecionados] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();

  async function carregarTudo() {
    try {
      const [rC, rE] = await Promise.all([
        fetch("/api/lgpd/campos-anonimizaveis").then((r) => r.json()),
        fetch("/api/lgpd/anonimizacoes").then((r) => r.json()),
      ]);
      if (rC.ok) setCampos(rC.data);
      if (rE.ok) setExecucoes(rE.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  function alternarCampo(campo: string) {
    setCamposSelecionados((atual) => (atual.includes(campo) ? atual.filter((c) => c !== campo) : [...atual, campo]));
  }

  async function anonimizar() {
    if (!entidade) return;
    setErro(undefined);
    setEnviando(true);
    try {
      const r = await fetch("/api/lgpd/anonimizar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entidade, entidadeId, campos: camposSelecionados }),
      });
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else {
        setEntidade("");
        setEntidadeId("");
        setCamposSelecionados([]);
        await carregarTudo();
      }
    } catch {
      setErro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviando(false); }
  }

  const camposDisponiveis = entidade ? campos[entidade] ?? [] : [];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/15 text-destructive">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo · R30</p>
          <h1 className="text-2xl font-semibold tracking-tight">LGPD — anonimização de registro</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Anonimiza os campos de dado pessoal de um registro indicado. Irreversível — o valor anterior fica só no relatório de auditoria abaixo.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Relatório de auditoria da execução</CardTitle>
          <CardDescription>Todas as anonimizações executadas, com o valor anterior de cada campo.</CardDescription>
        </CardHeader>
        <CardContent>
          {execucoes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma anonimização executada ainda.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Entidade</TableHead>
                  <TableHead>Registro</TableHead>
                  <TableHead>Campos</TableHead>
                  <TableHead>Valores anteriores</TableHead>
                  <TableHead>Executado em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {execucoes.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell><Badge variant="secondary">{ROTULO_ENTIDADE[e.entidade]}</Badge></TableCell>
                    <TableCell className="font-mono text-xs">{e.entidadeId}</TableCell>
                    <TableCell className="text-xs">{e.campos.join(", ")}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {Object.entries(e.valoresAnteriores).map(([k, v]) => `${k}: "${v}"`).join(" · ")}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{dataBr(e.executadoEm)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Anonimizar registro</CardTitle>
          <CardDescription>Informe a entidade, o id do registro e os campos a anonimizar.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Entidade</Label>
              <Select value={entidade} onValueChange={(v) => { setEntidade(v as EntidadeAnonimizavel); setCamposSelecionados([]); }}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(ROTULO_ENTIDADE) as EntidadeAnonimizavel[]).map((e) => <SelectItem key={e} value={e}>{ROTULO_ENTIDADE[e]}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Id do registro</Label>
              <Input placeholder="UUID do registro" value={entidadeId} onChange={(e) => setEntidadeId(e.target.value)} disabled={!entidade} />
            </div>
          </div>

          {entidade && (
            <div className="space-y-2">
              <Label>Campos a anonimizar</Label>
              <div className="flex flex-wrap gap-4">
                {camposDisponiveis.map((campo) => (
                  <label key={campo} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-input"
                      checked={camposSelecionados.includes(campo)}
                      onChange={() => alternarCampo(campo)}
                    />
                    {campo}
                  </label>
                ))}
              </div>
            </div>
          )}

          <Button variant="destructive" onClick={anonimizar} disabled={enviando || !entidade || !entidadeId || camposSelecionados.length === 0}>
            {enviando ? "Anonimizando..." : "Anonimizar"}
          </Button>
          {erro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao anonimizar</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
