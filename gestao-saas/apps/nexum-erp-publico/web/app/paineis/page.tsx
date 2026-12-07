"use client";
// R38 — Painel em tempo real com filtros pedidos na hora. O painel salvo guarda só a
// DEFINIÇÃO do filtro; toda vez que é carregado, os dados são buscados de novo no dataset
// ao vivo (R24) — nunca uma cópia congelada (cláusula 5.5).
import { useEffect, useState } from "react";
import { AlertCircle, LayoutDashboard, Plus, Save, Trash2 } from "lucide-react";
import type { DatasetBi, FiltroPainel, OperadorFiltroPainel, PainelSalvo } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const ROTULO_OPERADOR: Record<OperadorFiltroPainel, string> = {
  IGUAL: "é igual a",
  CONTEM: "contém",
  MAIOR_QUE: "é maior que",
  MENOR_QUE: "é menor que",
};

interface Resultado {
  total: number;
  totalFiltrado: number;
  data: Record<string, unknown>[];
}

export default function PaineisPage() {
  const [datasets, setDatasets] = useState<DatasetBi[]>([]);
  const [paineis, setPaineis] = useState<PainelSalvo[]>([]);

  const [nome, setNome] = useState("");
  const [dataset, setDataset] = useState("");
  const [filtros, setFiltros] = useState<FiltroPainel[]>([]);
  const [resultado, setResultado] = useState<Resultado>();
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string>();

  const datasetAtual = datasets.find((d) => d.nome === dataset);

  async function carregarTudo() {
    try {
      const [rD, rP] = await Promise.all([
        fetch("/api/bi/datasets").then((r) => r.json()),
        fetch("/api/paineis").then((r) => r.json()),
      ]);
      if (rD.ok) setDatasets(rD.data);
      if (rP.ok) setPaineis(rP.data);
    } catch { /* API fora do ar */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  function adicionarFiltro() {
    if (!datasetAtual) return;
    setFiltros((atual) => [...atual, { campo: datasetAtual.campos[0], operador: "IGUAL", valor: "" }]);
  }
  function atualizarFiltro(idx: number, campo: Partial<FiltroPainel>) {
    setFiltros((atual) => atual.map((f, i) => (i === idx ? { ...f, ...campo } : f)));
  }
  function removerFiltro(idx: number) {
    setFiltros((atual) => atual.filter((_, i) => i !== idx));
  }

  async function aplicar(datasetAlvo: string, filtrosAlvo: FiltroPainel[]) {
    setErro(undefined);
    setCarregando(true);
    try {
      const params = new URLSearchParams({ dataset: datasetAlvo });
      if (filtrosAlvo.length > 0) params.set("filtros", JSON.stringify(filtrosAlvo));
      const r = await fetch(`/api/paineis/preview?${params}`);
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else setResultado({ total: j.total, totalFiltrado: j.totalFiltrado, data: j.data });
    } catch {
      setErro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setCarregando(false); }
  }

  async function salvar() {
    setErro(undefined);
    setSalvando(true);
    try {
      const r = await fetch("/api/paineis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, dataset, filtros }),
      });
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else {
        setNome("");
        await carregarTudo();
      }
    } catch {
      setErro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setSalvando(false); }
  }

  function carregarPainelSalvo(p: PainelSalvo) {
    setNome(p.nome);
    setDataset(p.dataset);
    setFiltros(p.filtros);
    aplicar(p.dataset, p.filtros);
  }

  const colunas = resultado && resultado.data.length > 0 ? Object.keys(resultado.data[0]) : datasetAtual?.campos ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
          <LayoutDashboard className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo · R38</p>
          <h1 className="text-2xl font-semibold tracking-tight">Painéis com filtros salvos</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Monte um filtro sobre qualquer dataset e salve — o painel salvo guarda só a definição;
            os dados são sempre buscados ao vivo quando reaberto.
          </p>
        </div>
      </div>

      {paineis.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Painéis salvos</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {paineis.map((p) => (
              <Button key={p.id} size="sm" variant="outline" onClick={() => carregarPainelSalvo(p)}>
                {p.nome} <Badge variant="secondary" className="ml-1 font-mono text-[10px]">{p.dataset}</Badge>
              </Button>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Montar painel</CardTitle>
          <CardDescription>Escolha o dataset e adicione quantos filtros quiser.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Nome do painel</Label>
              <Input placeholder="Ex.: Contratos acima de R$ 50 mil" value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Dataset</Label>
              <Select value={dataset} onValueChange={(v) => { setDataset(v); setFiltros([]); setResultado(undefined); }}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
                <SelectContent>
                  {datasets.map((d) => <SelectItem key={d.nome} value={d.nome}>{d.titulo}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>

          {datasetAtual && (
            <div className="space-y-2">
              <Label>Filtros</Label>
              {filtros.map((f, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto] items-center">
                  <Select value={f.campo} onValueChange={(v) => atualizarFiltro(idx, { campo: v })}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {datasetAtual.campos.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Select value={f.operador} onValueChange={(v) => atualizarFiltro(idx, { operador: v as OperadorFiltroPainel })}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(Object.keys(ROTULO_OPERADOR) as OperadorFiltroPainel[]).map((o) => <SelectItem key={o} value={o}>{ROTULO_OPERADOR[o]}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Input placeholder="Valor" value={f.valor} onChange={(e) => atualizarFiltro(idx, { valor: e.target.value })} />
                  <Button type="button" size="icon" variant="ghost" onClick={() => removerFiltro(idx)} aria-label="Remover filtro">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button type="button" size="sm" variant="outline" onClick={adicionarFiltro}>
                <Plus className="h-4 w-4" /> Adicionar filtro
              </Button>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button onClick={() => aplicar(dataset, filtros)} disabled={carregando || !dataset}>
              {carregando ? "Aplicando..." : "Aplicar filtros"}
            </Button>
            <Button variant="outline" onClick={salvar} disabled={salvando || !dataset || !nome}>
              <Save className="h-4 w-4" /> {salvando ? "Salvando..." : "Salvar painel"}
            </Button>
          </div>
          {erro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {resultado && (
        <Card>
          <CardHeader>
            <CardTitle>Resultado — {resultado.totalFiltrado} de {resultado.total} registros</CardTitle>
            <CardDescription>Dados buscados agora mesmo no dataset ao vivo.</CardDescription>
          </CardHeader>
          <CardContent>
            {resultado.data.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum registro corresponde aos filtros.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    {colunas.map((c) => <TableHead key={c}>{c}</TableHead>)}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {resultado.data.map((registro, i) => (
                    <TableRow key={i}>
                      {colunas.map((c) => (
                        <TableCell key={c} className="font-mono text-xs">{String(registro[c] ?? "—")}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
