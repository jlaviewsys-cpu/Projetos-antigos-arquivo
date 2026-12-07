"use client";
// R25 — Drill-down em dashboard: indicador macro → NF. Reaproveita os dados já
// gravados pelo R22 (empenho, nota fiscal, lançamento contábil, patrimônio) —
// nenhuma tabela nova. Os indicadores vêm prontos do backend (não recalculados
// a cada clique, evidência de "sem perda de performance"); clicar numa linha
// abre o drill-down completo até a NF, sem reload de página.
import { useEffect, useState } from "react";
import { BarChart3, Landmark, Package, ReceiptText } from "lucide-react";
import type { IndicadoresR25, LiquidacaoResumo } from "@gestao/types";
import { BarCompare } from "@/components/bar-compare";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const indicadoresVazios: IndicadoresR25 = { totalLiquidado: 0, quantidadeLiquidacoes: 0, totalPatrimonial: 0, quantidadeBens: 0 };

export default function DashboardLiquidacoes() {
  const [indicadores, setIndicadores] = useState<IndicadoresR25>(indicadoresVazios);
  const [liquidacoes, setLiquidacoes] = useState<LiquidacaoResumo[]>([]);
  const [selecionada, setSelecionada] = useState<LiquidacaoResumo>();

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/r22/liquidacoes");
        const j = await r.json();
        if (j.ok) {
          setIndicadores(j.data.indicadores);
          setLiquidacoes(j.data.liquidacoes);
        }
      } catch { /* API fora do ar; a tela fica com os indicadores zerados */ }
    })();
  }, []);

  const cards = [
    { titulo: "Total liquidado", valor: brl(indicadores.totalLiquidado), icon: ReceiptText, cor: "text-chart-1" },
    { titulo: "Liquidações realizadas", valor: String(indicadores.quantidadeLiquidacoes), icon: BarChart3, cor: "text-chart-2" },
    { titulo: "Valor patrimonial incorporado", valor: brl(indicadores.totalPatrimonial), icon: Landmark, cor: "text-chart-3" },
    { titulo: "Bens incorporados", valor: String(indicadores.quantidadeBens), icon: Package, cor: "text-chart-4" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-2/15 text-chart-2">
          <BarChart3 className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo 09 · R25</p>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard de liquidações</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Os indicadores abaixo já vêm calculados do backend — nenhum recálculo acontece no
            navegador. Clique numa linha da tabela para navegar do indicador macro até a{" "}
            <strong className="text-foreground">nota fiscal de origem</strong>, o empenho baixado,
            o lançamento contábil e o bem incorporado, sem sair da tela.
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.titulo}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardDescription>{c.titulo}</CardDescription>
                  <Icon className={`h-4 w-4 ${c.cor}`} />
                </div>
                <CardTitle className="font-mono text-2xl">{c.valor}</CardTitle>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      {/* Liquidações + comparativo */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Liquidações</CardTitle>
            <CardDescription>Clique numa linha para ver o drill-down completo.</CardDescription>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Nota fiscal</TableHead>
                <TableHead>Fornecedor</TableHead>
                <TableHead>Empenho</TableHead>
                <TableHead className="text-right">Valor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {liquidacoes.length === 0 && (
                <TableRow><TableCell colSpan={5} className="text-muted-foreground">Nenhuma liquidação registrada ainda — use a tela /r22 pra gerar uma.</TableCell></TableRow>
              )}
              {liquidacoes.map((l) => (
                <TableRow key={l.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelecionada(l)}>
                  <TableCell className="font-mono text-xs">{new Date(l.data + "T00:00:00").toLocaleDateString("pt-BR")}</TableCell>
                  <TableCell className="font-mono text-xs">{l.notaFiscal.numero}</TableCell>
                  <TableCell>{l.notaFiscal.fornecedor}</TableCell>
                  <TableCell className="font-mono text-xs">{l.empenho.numero}</TableCell>
                  <TableCell className="text-right font-mono font-medium">{brl(l.valor)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Liquidado × Patrimonial</CardTitle>
            <CardDescription>Comparação dos totais acumulados.</CardDescription>
          </CardHeader>
          <CardContent>
            <BarCompare
              items={[
                { label: "Total liquidado", value: indicadores.totalLiquidado, tone: 1 },
                { label: "Valor patrimonial", value: indicadores.totalPatrimonial, tone: 3 },
              ]}
            />
          </CardContent>
        </Card>
      </div>

      <Sheet open={!!selecionada} onOpenChange={(aberto) => !aberto && setSelecionada(undefined)}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto p-6">
          {selecionada && (
            <>
              <SheetHeader className="p-0">
                <SheetTitle>Nota fiscal {selecionada.notaFiscal.numero}</SheetTitle>
                <SheetDescription>{selecionada.notaFiscal.descricaoBem} — {selecionada.notaFiscal.fornecedor}</SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-6 text-sm">
                <div>
                  <div className="font-medium text-foreground">Empenho</div>
                  <div className="text-muted-foreground font-mono">{selecionada.empenho.numero}</div>
                </div>

                <div>
                  <div className="font-medium text-foreground">Lançamento contábil</div>
                  <div className="text-muted-foreground">{selecionada.lancamento.historico}</div>
                  <div className="mt-2 space-y-1">
                    {selecionada.lancamento.partidas.map((p, i) => (
                      <div key={i} className="flex items-center justify-between rounded-md border px-3 py-1.5">
                        <span><Badge variant="outline" className="mr-2">{p.tipo}</Badge>{p.conta}</span>
                        <span className="font-medium">{brl(p.valor)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="font-medium text-foreground">Bem incorporado ao patrimônio</div>
                  <div className="mt-2 rounded-md border px-3 py-2">
                    <div className="font-mono text-xs text-muted-foreground">{selecionada.bem.tombamento}</div>
                    <div>{selecionada.bem.descricao}</div>
                    <div className="font-medium">{brl(selecionada.bem.valorAquisicao)}</div>
                  </div>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
