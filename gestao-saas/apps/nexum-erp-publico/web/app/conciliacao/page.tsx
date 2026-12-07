"use client";
// R18 — Tela de conciliação: importa OFX desconhecido e mostra o de-para
// (categoria sugerida + confiança + justificativa), com ajuste manual a 1 clique.
import { useRef, useState } from "react";
import { AlertCircle, FileWarning, LandmarkIcon, Receipt, TrendingDown, TrendingUp, Upload } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { BarCompare } from "@/components/bar-compare";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

interface Lancamento {
  data: string;
  valor: number;
  descricao: string;
  documento?: string;
}
interface Sugestao {
  lancamento: Lancamento;
  categoriaSugerida: string;
  confianca: number;
  regra: string;
}
interface Resultado {
  totalLancamentos: number;
  somaCreditos: number;
  somaDebitos: number;
  sugestoes: Sugestao[];
  persistido: boolean;
  avisoPersistencia?: string;
}

const CATEGORIAS = [
  "Impostos e encargos", "Tarifas bancárias", "Folha de pagamento", "Energia elétrica",
  "Água e saneamento", "Telecom e internet", "Aluguel e condomínio", "Rendimentos de aplicação",
  "Estornos e devoluções", "Recebimentos via PIX", "Pagamentos via PIX",
  "Transferências recebidas (TED/DOC)", "Transferências enviadas (TED/DOC)",
  "Pagamento de boleto/título", "Recebimentos a classificar", "Pagamentos a classificar",
];

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function CorConfianca({ c }: { c: number }) {
  const className =
    c >= 0.8
      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
      : c >= 0.5
        ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30"
        : "bg-destructive/15 text-destructive border-destructive/30";
  return <Badge variant="outline" className={className}>{(c * 100).toFixed(0)}%</Badge>;
}

export default function Conciliacao() {
  const arquivo = useRef<HTMLInputElement>(null);
  const [nomeArquivo, setNomeArquivo] = useState<string>();
  const [resultado, setResultado] = useState<Resultado>();
  const [ajustes, setAjustes] = useState<Record<number, string>>({});
  const [erro, setErro] = useState<string>();
  const [carregando, setCarregando] = useState(false);

  async function importar() {
    const f = arquivo.current?.files?.[0];
    if (!f) return setErro("Selecione um arquivo OFX.");
    setErro(undefined); setResultado(undefined); setAjustes({}); setCarregando(true);
    setNomeArquivo(f.name);
    try {
      const resp = await fetch(`/api/conciliacao/importar?nomeArquivo=${encodeURIComponent(f.name)}`, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: await f.text(),
      });
      const json = await resp.json();
      if (json.ok) setResultado(json.data);
      else setErro(json.error?.mensagem ?? "Falha ao processar o arquivo.");
    } catch {
      setErro("API indisponível. Verifique se apps/api está rodando (npm run dev --workspace apps/api).");
    } finally {
      setCarregando(false);
    }
  }

  const kpis = resultado && [
    { label: "Arquivo", valor: nomeArquivo ?? "-", icon: FileWarning },
    { label: "Lançamentos", valor: String(resultado.totalLancamentos), icon: Receipt },
    { label: "Créditos", valor: brl(resultado.somaCreditos), icon: TrendingUp },
    { label: "Débitos", valor: brl(resultado.somaDebitos), icon: TrendingDown },
  ];

  const confiancaAlta = resultado?.sugestoes.filter((s) => s.confianca >= 0.8).length ?? 0;
  const confiancaMedia = resultado?.sugestoes.filter((s) => s.confianca >= 0.5 && s.confianca < 0.8).length ?? 0;
  const confiancaBaixa = resultado?.sugestoes.filter((s) => s.confianca < 0.5).length ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2">
          <LandmarkIcon className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo 04 · R18</p>
          <h1 className="text-2xl font-semibold tracking-tight">Conciliação bancária</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Importe qualquer extrato OFX (1.x ou 2.x). O motor categoriza automaticamente cada lançamento e{" "}
            <strong className="text-foreground">explica o porquê</strong> de cada sugestão. Ajuste divergências
            no seletor da linha.
          </p>
        </div>
      </div>

      {resultado && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {kpis!.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Card key={kpi.label}>
                <CardHeader className="space-y-1 p-4">
                  <div className="flex items-center justify-between">
                    <CardDescription className="text-xs uppercase tracking-wide">{kpi.label}</CardDescription>
                    <Icon className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <CardTitle className="font-mono text-lg">{kpi.valor}</CardTitle>
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}

      {resultado && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Lançamentos categorizados</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead>Categoria (de-para)</TableHead>
                    <TableHead>Confiança</TableHead>
                    <TableHead>Por quê (regra aplicada)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {resultado.sugestoes.map((s, i) => (
                    <TableRow key={i} className={s.confianca < 0.5 ? "bg-chart-4/5" : undefined}>
                      <TableCell className="font-mono text-xs">{new Date(s.lancamento.data + "T00:00:00").toLocaleDateString("pt-BR")}</TableCell>
                      <TableCell>{s.lancamento.descricao}</TableCell>
                      <TableCell className={cn("whitespace-nowrap text-right font-mono", s.lancamento.valor < 0 ? "text-destructive" : "text-chart-2")}>
                        {brl(s.lancamento.valor)}
                      </TableCell>
                      <TableCell>
                        <Select value={ajustes[i] ?? s.categoriaSugerida} onValueChange={(v) => setAjustes({ ...ajustes, [i]: v })}>
                          <SelectTrigger className="w-[220px]"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {CATEGORIAS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        {ajustes[i] && ajustes[i] !== s.categoriaSugerida && (
                          <div className="mt-1 text-xs text-chart-4">ajustado manualmente</div>
                        )}
                      </TableCell>
                      <TableCell><CorConfianca c={s.confianca} /></TableCell>
                      <TableCell className="text-xs text-muted-foreground">{s.regra}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Distribuição de confiança</CardTitle>
              <CardDescription>Quantidade de lançamentos por faixa.</CardDescription>
            </CardHeader>
            <CardContent>
              <BarCompare
                format={(v) => String(v)}
                items={[
                  { label: "Alta (≥80%)", value: confiancaAlta, tone: 2 },
                  { label: "Média (50–79%)", value: confiancaMedia, tone: 1 },
                  { label: "Baixa (<50%)", value: confiancaBaixa, tone: 4 },
                ]}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {resultado && (
        <Card>
          <CardHeader>
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-4/15 text-chart-4">
                <FileWarning className="h-5 w-5" />
              </div>
              <div>
                <CardTitle>Status da persistência</CardTitle>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <Alert className={resultado.persistido ? "border-chart-2/30 bg-chart-2/10" : "border-chart-4/30 bg-chart-4/10"}>
              <AlertDescription className={resultado.persistido ? "text-chart-2" : "text-chart-4"}>
                {resultado.persistido
                  ? "Extrato gravado no Supabase (extrato_importado, lançamentos e audit_log)."
                  : `Resultado exibido, mas NÃO persistido: ${resultado.avisoPersistencia ?? "motivo desconhecido"}`}
              </AlertDescription>
            </Alert>
            <p className="text-xs text-muted-foreground">
              Próximo passo: conciliar contra lançamentos internos (de-para) e permitir marcar como
              conciliado direto na tela.
            </p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Importar extrato</CardTitle>
              <CardDescription>Arquivo OFX (1.x ou 2.x).</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Input ref={arquivo} type="file" accept=".ofx,.OFX,text/plain" className="max-w-sm" />
          <Button onClick={importar} disabled={carregando}>
            <Upload className="h-4 w-4" />
            {carregando ? "Processando..." : "Importar e categorizar"}
          </Button>
        </CardContent>
      </Card>

      {erro && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Arquivo rejeitado</AlertTitle>
          <AlertDescription>{erro}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
