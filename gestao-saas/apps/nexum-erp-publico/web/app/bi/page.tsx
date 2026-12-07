"use client";
// R24 — API REST de extração de dados para BI de terceiros (ex.: Power BI). Cada dataset do
// catálogo é lido em tempo real do banco (nunca hardcoded — cláusula 5.5); a URL de cada um
// pode ser colada direto no conector Web do Power BI/Excel.
import { useEffect, useState } from "react";
import { Check, Copy, Database, ExternalLink } from "lucide-react";
import type { DatasetBi } from "@gestao/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function BiPage() {
  const [datasets, setDatasets] = useState<DatasetBi[]>([]);
  const [selecionado, setSelecionado] = useState<string>();
  const [amostra, setAmostra] = useState<unknown>();
  const [carregando, setCarregando] = useState(false);
  const [copiado, setCopiado] = useState<string>();

  useEffect(() => {
    fetch("/api/bi/datasets")
      .then((r) => r.json())
      .then((j) => { if (j.ok) setDatasets(j.data); })
      .catch(() => { /* API fora do ar */ });
  }, []);

  function urlDataset(nome: string) {
    const caminho = `/api/bi/datasets/${nome}`;
    return typeof window !== "undefined" ? `${window.location.origin}${caminho}` : caminho;
  }

  async function verAmostra(nome: string) {
    setSelecionado(nome);
    setCarregando(true);
    setAmostra(undefined);
    try {
      const r = await fetch(`/api/bi/datasets/${nome}`);
      const j = await r.json();
      setAmostra(j.ok ? j.data : j);
    } catch {
      setAmostra({ erro: "API indisponível. Rode: npm run dev --workspace apps/api" });
    } finally { setCarregando(false); }
  }

  async function copiarUrl(nome: string) {
    await navigator.clipboard.writeText(urlDataset(nome));
    setCopiado(nome);
    setTimeout(() => setCopiado(undefined), 1500);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2">
          <Database className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo · R24</p>
          <h1 className="text-2xl font-semibold tracking-tight">API de exportação para BI</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Catálogo de datasets em JSON, prontos para o conector Web do Power BI, Excel ou qualquer
            ferramenta de BI de terceiros — cada URL retorna os dados reais do banco.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {datasets.map((d) => (
          <Card key={d.nome}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{d.titulo}</CardTitle>
                <Badge variant="secondary" className="font-mono text-[10px]">{d.nome}</Badge>
              </div>
              <CardDescription>{d.descricao}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">Campos: {d.campos.join(", ")}</p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => verAmostra(d.nome)}>
                  <ExternalLink className="h-4 w-4" /> Ver amostra
                </Button>
                <Button size="sm" variant="outline" onClick={() => copiarUrl(d.nome)}>
                  {copiado === d.nome ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiado === d.nome ? "Copiado" : "Copiar URL"}
                </Button>
              </div>
              <p className="truncate rounded-md bg-muted px-2 py-1 font-mono text-[11px] text-muted-foreground">{urlDataset(d.nome)}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {selecionado && (
        <Card>
          <CardHeader>
            <CardTitle>Amostra — {selecionado}</CardTitle>
            <CardDescription>Resposta real da API (JSON), a mesma que uma ferramenta de BI receberia.</CardDescription>
          </CardHeader>
          <CardContent>
            {carregando ? (
              <p className="text-sm text-muted-foreground">Carregando...</p>
            ) : (
              <pre className="max-h-96 overflow-auto rounded-md bg-muted p-3 font-mono text-xs">{JSON.stringify(amostra, null, 2)}</pre>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
