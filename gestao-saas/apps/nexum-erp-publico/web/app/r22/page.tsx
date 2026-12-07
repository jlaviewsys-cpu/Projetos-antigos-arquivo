"use client";
// R22 — Liquidação integrada: liquidar a NF de um bem permanente dispara, na MESMA
// transação, baixa de empenho + lançamento contábil + incorporação patrimonial.
// Evidência exigida: teste validado das três ações simultâneas. A tela deixa claro
// que é uma operação atômica — se o saldo do empenho não cobrir a NF, nada é gravado.
import { useEffect, useState } from "react";
import { AlertCircle, Boxes, FileStack, ReceiptText, Wallet2, Zap } from "lucide-react";
import type { BemPatrimonial, Empenho, NotaFiscal, ResultadoLiquidacao } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function LiquidacaoIntegrada() {
  const [empenhos, setEmpenhos] = useState<Empenho[]>([]);
  const [notas, setNotas] = useState<NotaFiscal[]>([]);
  const [patrimonio, setPatrimonio] = useState<BemPatrimonial[]>([]);

  const [formEmpenho, setFormEmpenho] = useState({ numero: "", fornecedor: "", descricao: "", quantidade: "", valorEmpenhado: "" });
  const [formNota, setFormNota] = useState({ numero: "", fornecedor: "", descricaoBem: "", quantidade: "", valor: "", empenhoId: "" });
  const [notaSelecionadaId, setNotaSelecionadaId] = useState("");

  const [erroEmpenho, setErroEmpenho] = useState<string>();
  const [erroNota, setErroNota] = useState<string>();
  const [erroLiquidacao, setErroLiquidacao] = useState<string>();
  const [enviandoEmpenho, setEnviandoEmpenho] = useState(false);
  const [enviandoNota, setEnviandoNota] = useState(false);
  const [liquidando, setLiquidando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoLiquidacao>();

  async function carregarTudo() {
    try {
      const [rEmpenhos, rNotas, rPatrimonio] = await Promise.all([
        fetch("/api/r22/empenhos").then((r) => r.json()),
        fetch("/api/r22/notas?pendentes=true").then((r) => r.json()),
        fetch("/api/r22/patrimonio").then((r) => r.json()),
      ]);
      if (rEmpenhos.ok) setEmpenhos(rEmpenhos.data);
      if (rNotas.ok) setNotas(rNotas.data);
      if (rPatrimonio.ok) setPatrimonio(rPatrimonio.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  async function criarEmpenho() {
    setErroEmpenho(undefined);
    setEnviandoEmpenho(true);
    try {
      const r = await fetch("/api/r22/empenhos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formEmpenho,
          quantidade: Number(String(formEmpenho.quantidade).replace(",", ".")),
          valorEmpenhado: Number(String(formEmpenho.valorEmpenhado).replace(",", ".")),
        }),
      });
      const j = await r.json();
      if (!j.ok) setErroEmpenho(j.error?.mensagem);
      else {
        setFormEmpenho({ numero: "", fornecedor: "", descricao: "", quantidade: "", valorEmpenhado: "" });
        await carregarTudo();
      }
    } catch {
      setErroEmpenho("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoEmpenho(false); }
  }

  async function criarNota() {
    setErroNota(undefined);
    setEnviandoNota(true);
    try {
      const r = await fetch("/api/r22/notas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formNota,
          quantidade: Number(String(formNota.quantidade).replace(",", ".")),
          valor: Number(String(formNota.valor).replace(",", ".")),
        }),
      });
      const j = await r.json();
      if (!j.ok) setErroNota(j.error?.mensagem);
      else {
        setFormNota({ numero: "", fornecedor: "", descricaoBem: "", quantidade: "", valor: "", empenhoId: "" });
        await carregarTudo();
      }
    } catch {
      setErroNota("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoNota(false); }
  }

  async function liquidar() {
    setErroLiquidacao(undefined);
    setResultado(undefined);
    setLiquidando(true);
    try {
      const r = await fetch("/api/r22/liquidar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notaFiscalId: notaSelecionadaId }),
      });
      const j = await r.json();
      if (!j.ok) setErroLiquidacao(j.error?.mensagem);
      else {
        setResultado(j.data);
        setNotaSelecionadaId("");
        await carregarTudo();
      }
    } catch {
      setErroLiquidacao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setLiquidando(false); }
  }

  const totalEmpenhado = empenhos.reduce((s, e) => s + e.valorEmpenhado, 0);
  const totalLiquidado = empenhos.reduce((s, e) => s + e.valorLiquidado, 0);
  const saldoDisponivel = empenhos.reduce((s, e) => s + e.saldo, 0);

  const kpis = [
    { label: "Total empenhado", valor: brl(totalEmpenhado), icon: Wallet2 },
    { label: "Total liquidado", valor: brl(totalLiquidado), icon: ReceiptText },
    { label: "Saldo disponível", valor: brl(saldoDisponivel), icon: FileStack },
    { label: "Bens incorporados", valor: String(patrimonio.length), icon: Boxes },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-5/15 text-chart-5">
          <ReceiptText className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo 07 · R22</p>
          <h1 className="text-2xl font-semibold tracking-tight">Liquidação integrada</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Liquidar a nota fiscal de um bem permanente dispara, na <strong className="text-foreground">mesma transação</strong>,
            os três efeitos: baixa do empenho, lançamento contábil (partida dobrada) e incorporação ao
            patrimônio. É atômico — se o saldo do empenho não cobrir a NF, <strong className="text-foreground">nada é gravado</strong>.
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
                <CardTitle className="font-mono text-lg">{kpi.valor}</CardTitle>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      {/* Empenhos + Inventário patrimonial */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Empenhos</CardTitle>
            <CardDescription>Saldo disponível para liquidação de cada empenho.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Número</TableHead>
                  <TableHead>Fornecedor</TableHead>
                  <TableHead>Qtd.</TableHead>
                  <TableHead className="text-right">Empenhado</TableHead>
                  <TableHead className="text-right">Liquidado</TableHead>
                  <TableHead className="text-right">Saldo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {empenhos.length === 0 && <TableRow><TableCell colSpan={6} className="text-muted-foreground">Nenhum empenho cadastrado ainda.</TableCell></TableRow>}
                {empenhos.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="font-mono text-xs">{e.numero}</TableCell>
                    <TableCell>{e.fornecedor}</TableCell>
                    <TableCell>{e.quantidade}</TableCell>
                    <TableCell className="text-right font-mono">{brl(e.valorEmpenhado)}</TableCell>
                    <TableCell className="text-right font-mono">{brl(e.valorLiquidado)}</TableCell>
                    <TableCell className={e.saldo > 0 ? "text-right font-mono font-medium text-chart-2" : "text-right font-mono text-muted-foreground"}>{brl(e.saldo)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Inventário patrimonial</CardTitle>
            <CardDescription>Bens incorporados via liquidação.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tombamento</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {patrimonio.length === 0 && <TableRow><TableCell colSpan={2} className="text-muted-foreground">Nenhum bem incorporado ainda.</TableCell></TableRow>}
                {patrimonio.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell>
                      <div className="font-mono text-xs">{b.tombamento}</div>
                      <div className="text-xs text-muted-foreground">{b.descricao}</div>
                    </TableCell>
                    <TableCell className="text-right font-mono">{brl(b.valorAquisicao)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Ações — liquidar */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-5/15 text-chart-5">
              <Zap className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Liquidar (dispara os 3 efeitos atomicamente)</CardTitle>
              <CardDescription>Baixa de empenho + lançamento contábil + incorporação patrimonial, na mesma transação.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select value={notaSelecionadaId} onValueChange={setNotaSelecionadaId}>
              <SelectTrigger className="w-[320px]"><SelectValue placeholder="Nota fiscal pendente..." /></SelectTrigger>
              <SelectContent>
                {notas.map((n) => <SelectItem key={n.id} value={n.id}>{n.numero} — {n.descricaoBem} ({brl(n.valor)})</SelectItem>)}
              </SelectContent>
            </Select>
            <Button onClick={liquidar} disabled={liquidando || !notaSelecionadaId}>
              <Zap className="h-4 w-4" />
              {liquidando ? "Liquidando..." : "Liquidar"}
            </Button>
          </div>
          {notas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma nota fiscal pendente. Cadastre uma abaixo.</p>}

          {erroLiquidacao && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Liquidação NÃO gravada (rollback)</AlertTitle>
              <AlertDescription>{erroLiquidacao}</AlertDescription>
            </Alert>
          )}

          {resultado && (
            <Alert className="border-chart-2/30 bg-chart-2/10">
              <AlertTitle className="text-chart-2">
                Liquidação atômica gravada — empenho baixado + lançamento contábil + bem incorporado + audit_log.
              </AlertTitle>
              <AlertDescription>
                <div className="mt-2 grid gap-4 sm:grid-cols-3 font-mono text-xs">
                  <div>
                    <div className="font-sans font-medium text-foreground">Empenho {resultado.empenho.numero}</div>
                    <div>Saldo antes: {brl(resultado.empenho.saldoAnterior)}</div>
                    <div>Saldo depois: {brl(resultado.empenho.saldoNovo)}</div>
                  </div>
                  <div>
                    <div className="font-sans font-medium text-foreground">Lançamento contábil</div>
                    <div className="font-sans">{resultado.lancamento.historico}</div>
                    {resultado.lancamento.partidas.map((p, i) => (
                      <div key={i}>{p.tipo} — {p.conta}: {brl(p.valor)}</div>
                    ))}
                  </div>
                  <div>
                    <div className="font-sans font-medium text-foreground">Bem incorporado</div>
                    <div>{resultado.bem.tombamento}</div>
                    <div className="font-sans">{resultado.bem.descricao}</div>
                    <div>{brl(resultado.bem.valorAquisicao)}</div>
                  </div>
                </div>
              </AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Ações — cadastrar empenho */}
      <Card>
        <CardHeader>
          <CardTitle>Cadastrar empenho</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Número</Label>
              <Input placeholder="2026NE000123" value={formEmpenho.numero} onChange={(e) => setFormEmpenho({ ...formEmpenho, numero: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Fornecedor</Label>
              <Input value={formEmpenho.fornecedor} onChange={(e) => setFormEmpenho({ ...formEmpenho, fornecedor: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição</Label>
              <Input value={formEmpenho.descricao} onChange={(e) => setFormEmpenho({ ...formEmpenho, descricao: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Quantidade (pedido)</Label>
              <Input placeholder="1" value={formEmpenho.quantidade} onChange={(e) => setFormEmpenho({ ...formEmpenho, quantidade: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Valor empenhado (R$)</Label>
              <Input placeholder="5000,00" value={formEmpenho.valorEmpenhado} onChange={(e) => setFormEmpenho({ ...formEmpenho, valorEmpenhado: e.target.value })} />
            </div>
          </div>
          <Button onClick={criarEmpenho} disabled={enviandoEmpenho}>
            {enviandoEmpenho ? "Gravando..." : "Cadastrar empenho"}
          </Button>

          {erroEmpenho && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao cadastrar</AlertTitle>
              <AlertDescription>{erroEmpenho}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Ações — cadastrar NF */}
      <Card>
        <CardHeader>
          <CardTitle>Cadastrar nota fiscal do bem permanente</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label>Número da NF</Label>
              <Input value={formNota.numero} onChange={(e) => setFormNota({ ...formNota, numero: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Fornecedor</Label>
              <Input value={formNota.fornecedor} onChange={(e) => setFormNota({ ...formNota, fornecedor: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Descrição do bem</Label>
              <Input value={formNota.descricaoBem} onChange={(e) => setFormNota({ ...formNota, descricaoBem: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Quantidade (faturada)</Label>
              <Input placeholder="1" value={formNota.quantidade} onChange={(e) => setFormNota({ ...formNota, quantidade: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Valor (R$)</Label>
              <Input placeholder="5000,00" value={formNota.valor} onChange={(e) => setFormNota({ ...formNota, valor: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Empenho</Label>
              <Select value={formNota.empenhoId} onValueChange={(v) => setFormNota({ ...formNota, empenhoId: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione o empenho..." /></SelectTrigger>
                <SelectContent>
                  {empenhos.map((e) => <SelectItem key={e.id} value={e.id}>{e.numero} (saldo {brl(e.saldo)})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button onClick={criarNota} disabled={enviandoNota || !formNota.empenhoId}>
            {enviandoNota ? "Gravando..." : "Cadastrar NF"}
          </Button>

          {erroNota && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao cadastrar</AlertTitle>
              <AlertDescription>{erroNota}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
