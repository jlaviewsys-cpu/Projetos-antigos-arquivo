"use client";
// R01/R05/R08 — Módulo Folha em layout de dashboard: KPIs no topo, "Holerites recentes" +
// "Trilha salarial" (timeline) lado a lado, "Composição do holerite" na tabela larga, e as
// ações (calcular / alterar salário / consultar) abaixo. Os KPIs e a lista de holerites
// recentes são acumulados NA SESSÃO a partir do que o usuário calcula ao vivo — nada é
// hardcoded (cláusula 5.5). O mesmo formulário funciona com qualquer empregado/ponto.
import { useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  Calculator,
  CalendarDays,
  FileWarning,
  History,
  Search,
  TrendingUp,
  Wallet2,
} from "lucide-react";
import type { AlteracaoSalarial, HistoricoSalarial, Holerite, Regime } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { BarCompare } from "@/components/bar-compare";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { GuardaAcesso } from "@/components/guarda-acesso";
import { perfilPermiteModulo, usePapelAcesso } from "@/lib/perfil-acesso";
import { cn } from "@/lib/utils";

interface RespostaCalculo extends Holerite {
  persistido: boolean;
  avisoPersistencia?: string;
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const chave = (h: Pick<Holerite, "competencia"> & { empregado: { matricula: string } }) =>
  `${h.empregado.matricula}·${h.competencia}`;

const CORES_TIPO: Record<string, string> = {
  PROVENTO: "text-chart-2",
  DESCONTO: "text-destructive",
  INFORMATIVA: "text-muted-foreground",
  BASE: "text-foreground",
};

const EXEMPLO_PONTO = `# 1 dia por linha: AAAA-MM-DD entrada saida entrada saida (pares)
2026-07-01 08:00 12:00 13:00 18:00
2026-07-02 08:00 12:00 13:00 20:00
2026-07-03 08:05 12:00 13:00 17:55
2026-07-06 08:00 12:00 13:00 17:00 21:00
2026-07-07`;

export default function Folha() {
  const pathname = usePathname();
  const [papel] = usePapelAcesso();
  const arquivo = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    matricula: "",
    nome: "",
    salarioBase: "",
    regime: "CLT" as Regime,
    dependentes: "0",
    competencia: "",
  });
  const [nomeArquivoPonto, setNomeArquivoPonto] = useState<string>();
  // Acumulados na sessão — alimentam KPIs e a tabela "Holerites recentes".
  const [holerites, setHolerites] = useState<RespostaCalculo[]>([]);
  // Holerite atualmente aberto na "Composição do holerite" (clicável na tabela de recentes).
  const [holerite, setHolerite] = useState<RespostaCalculo>();
  const [erro, setErro] = useState<string>();
  const [calculando, setCalculando] = useState(false);

  // R08 — alteração salarial retroativa + versionamento (trilha)
  const [formAlteracao, setFormAlteracao] = useState({ matricula: "", salarioNovo: "", competenciaVigencia: "", motivo: "" });
  const [historico, setHistorico] = useState<HistoricoSalarial[]>([]);
  const [nomeTrilha, setNomeTrilha] = useState<string>();
  const [ultimaAlteracao, setUltimaAlteracao] = useState<AlteracaoSalarial>();
  const [erroAlteracao, setErroAlteracao] = useState<string>();
  const [enviandoAlteracao, setEnviandoAlteracao] = useState(false);

  const [competenciaConsulta, setCompetenciaConsulta] = useState("");
  const [salarioConsultado, setSalarioConsultado] = useState<number>();
  const [consultando, setConsultando] = useState(false);
  const [erroConsulta, setErroConsulta] = useState<string>();

  function preencherExemplo() {
    setForm({ matricula: "1001", nome: "Maria da Silva", salarioBase: "3200", regime: "CLT", dependentes: "1", competencia: "2026-07" });
  }

  async function calcular() {
    setErro(undefined);

    if (!form.matricula || !form.nome || !form.salarioBase || !form.competencia) {
      setErro("Preencha matrícula, nome, salário base e competência.");
      return;
    }
    const salario = Number(String(form.salarioBase).replace(",", "."));
    if (!(salario > 0)) {
      setErro("Salário base deve ser um número maior que zero.");
      return;
    }

    const f = arquivo.current?.files?.[0];
    const ponto = f ? await f.text() : "";
    setNomeArquivoPonto(f?.name);
    setCalculando(true);
    try {
      const resp = await fetch("/api/folha/calcular", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          empregado: { matricula: form.matricula, nome: form.nome, salarioBase: salario, regime: form.regime, dependentes: Number(form.dependentes) || 0 },
          competencia: form.competencia,
          ponto,
        }),
      });
      const json = await resp.json();
      if (json.ok) {
        const novo: RespostaCalculo = json.data;
        setHolerite(novo);
        setHolerites((prev) => [novo, ...prev.filter((h) => chave(h) !== chave(novo))]);
      } else {
        setErro(json.error?.mensagem ?? "Falha ao calcular a folha.");
      }
    } catch {
      setErro("API indisponível. Verifique se apps/api está rodando (npm run dev --workspace apps/api).");
    } finally {
      setCalculando(false);
    }
  }

  async function carregarHistorico(matricula: string) {
    if (!matricula) {
      setHistorico([]);
      setNomeTrilha(undefined);
      return;
    }
    try {
      const r = await fetch(`/api/folha/empregados/${encodeURIComponent(matricula)}/historico-salarial`);
      const j = await r.json();
      if (j.ok) {
        setHistorico(j.data);
        setNomeTrilha(matricula);
      }
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  async function registrarAlteracao() {
    setErroAlteracao(undefined);
    setUltimaAlteracao(undefined);
    setEnviandoAlteracao(true);
    try {
      const r = await fetch(`/api/folha/empregados/${encodeURIComponent(formAlteracao.matricula)}/salario`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          salarioNovo: Number(String(formAlteracao.salarioNovo).replace(",", ".")),
          competenciaVigencia: formAlteracao.competenciaVigencia,
          motivo: formAlteracao.motivo,
        }),
      });
      const j = await r.json();
      if (!j.ok) setErroAlteracao(j.error?.mensagem);
      else {
        setUltimaAlteracao(j.data);
        setFormAlteracao({ ...formAlteracao, salarioNovo: "", competenciaVigencia: "", motivo: "" });
        await carregarHistorico(formAlteracao.matricula);
      }
    } catch {
      setErroAlteracao("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviandoAlteracao(false); }
  }

  async function consultarSalario() {
    setErroConsulta(undefined);
    setSalarioConsultado(undefined);
    setConsultando(true);
    try {
      const r = await fetch(
        `/api/folha/empregados/${encodeURIComponent(formAlteracao.matricula)}/salario-vigente?competencia=${encodeURIComponent(competenciaConsulta)}`
      );
      const j = await r.json();
      if (!j.ok) setErroConsulta(j.error?.mensagem);
      else setSalarioConsultado(j.data.salario);
    } catch {
      setErroConsulta("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setConsultando(false); }
  }

  // KPIs agregados dos holerites calculados nesta sessão.
  const totalBruto = holerites.reduce((s, h) => s + h.totalProventos, 0);
  const totalLiquido = holerites.reduce((s, h) => s + h.liquido, 0);
  const empregadosUnicos = new Set(holerites.map((h) => h.empregado.matricula)).size;
  const competenciaAberta = holerites[0]?.competencia;

  const kpis = [
    {
      label: "Competência aberta",
      valor: competenciaAberta ?? "—",
      nota: `${holerites.length} holerite${holerites.length === 1 ? "" : "s"} calculado${holerites.length === 1 ? "" : "s"}`,
      icon: CalendarDays,
    },
    {
      label: "Total bruto",
      valor: brl(totalBruto),
      nota: `${empregadosUnicos} empregado${empregadosUnicos === 1 ? "" : "s"} ${empregadosUnicos === 1 ? "ativo" : "ativos"}`,
      icon: TrendingUp,
    },
    {
      label: "Total líquido",
      valor: brl(totalLiquido),
      nota: "após INSS/RPPS e IRRF",
      icon: Wallet2,
    },
    {
      label: "Alterações salariais",
      valor: String(historico.length),
      nota: nomeTrilha ? `matrícula ${nomeTrilha} · historico_salarial` : "informe uma matrícula abaixo",
      icon: History,
    },
  ];

  const bases = holerite && [
    ["Base INSS/RPPS", brl(holerite.baseINSS)],
    ["Base IRRF", brl(holerite.baseIRRF)],
    ["Base FGTS", brl(holerite.baseFGTS)],
    ["FGTS depositado", brl(holerite.fgtsDepositado)],
  ];

  if (!perfilPermiteModulo(papel, pathname)) return <GuardaAcesso>{null}</GuardaAcesso>;

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
          <Wallet2 className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Módulo 01 · R01 · R05 · R08</p>
          <h1 className="text-2xl font-semibold tracking-tight">Folha de pagamento</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Parametriza CCT/ACT, importa ponto com erros e calcula o holerite com{" "}
            <strong className="text-foreground">cada verba explicada</strong>. Alterações salariais
            retroativas ficam versionadas — o sistema resolve o valor certo por competência (R08).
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
                <p className="text-xs text-muted-foreground">{kpi.nota}</p>
              </CardHeader>
            </Card>
          );
        })}
      </div>

      {/* Holerites recentes + Trilha salarial */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Holerites recentes</CardTitle>
            <CardDescription>Calculados nesta sessão. Clique numa linha para ver a composição.</CardDescription>
          </CardHeader>
          <CardContent>
            {holerites.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum holerite ainda — use <strong className="text-foreground">Calcular holerite</strong> mais abaixo.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Matrícula</TableHead>
                    <TableHead>Empregado</TableHead>
                    <TableHead>Competência</TableHead>
                    <TableHead className="text-right">Líquido</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {holerites.map((h) => {
                    const ativo = holerite && chave(holerite) === chave(h);
                    return (
                      <TableRow
                        key={chave(h)}
                        onClick={() => setHolerite(h)}
                        className={cn("cursor-pointer", ativo && "bg-accent/50")}
                      >
                        <TableCell className="font-mono text-xs">{h.empregado.matricula}</TableCell>
                        <TableCell>{h.empregado.nome}</TableCell>
                        <TableCell className="font-mono text-xs">{h.competencia}</TableCell>
                        <TableCell className="text-right font-mono">{brl(h.liquido)}</TableCell>
                        <TableCell>
                          <Badge variant="secondary" className={cn("font-normal", h.persistido ? "text-chart-2" : "text-chart-4")}>
                            {h.persistido ? "Gravado" : "Não gravado"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Trilha salarial{nomeTrilha ? ` — ${nomeTrilha}` : ""}</CardTitle>
            <CardDescription>Versionamento retroativo (R08).</CardDescription>
          </CardHeader>
          <CardContent>
            {historico.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhuma alteração registrada. Informe uma matrícula na seção de alteração salarial.
              </p>
            ) : (
              <ol className="relative space-y-4 border-l border-border pl-4">
                {historico.map((h) => (
                  <li key={h.id} className="relative">
                    <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-chart-2 ring-4 ring-card" />
                    <div className="font-mono text-sm">
                      {brl(h.salarioAnterior)} → <span className="font-medium text-foreground">{brl(h.salarioNovo)}</span>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Vigente a partir de {h.competenciaVigencia} · {h.motivo}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Composição do holerite selecionado */}
      {holerite && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle>Composição do holerite — {holerite.empregado.nome}</CardTitle>
                  <CardDescription>
                    Competência {holerite.competencia} · cada verba com a regra aplicada.
                  </CardDescription>
                </div>
                <Badge
                  variant="secondary"
                  className={cn("font-normal", holerite.persistido ? "text-chart-2" : "text-chart-4")}
                >
                  {holerite.persistido
                    ? "Gravado no Supabase"
                    : `Não persistido: ${holerite.avisoPersistencia ?? "motivo desconhecido"}`}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Código</TableHead>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Referência</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead>Por quê (regra aplicada)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {holerite.verbas.map((v, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-mono text-xs">{v.codigo}</TableCell>
                      <TableCell>{v.descricao}</TableCell>
                      <TableCell className={cn("font-medium", CORES_TIPO[v.tipo])}>{v.tipo}</TableCell>
                      <TableCell>{v.referencia ?? "-"}</TableCell>
                      <TableCell className="whitespace-nowrap text-right font-mono">{brl(v.valor)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{v.regra}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-2">
                  <p className="text-sm font-medium">Proventos × descontos</p>
                  <BarCompare
                    items={[
                      { label: "Total proventos", value: holerite.totalProventos, tone: 2 },
                      { label: "Total descontos", value: holerite.totalDescontos, tone: 4 },
                    ]}
                  />
                </div>
                <div className="flex flex-wrap content-start gap-2">
                  {bases!.map(([rotulo, valor]) => (
                    <Badge key={rotulo} variant="secondary" className="px-3 py-1.5 text-xs font-normal">
                      <span className="text-muted-foreground">{rotulo}:</span>&nbsp;<strong className="font-mono">{valor}</strong>
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-4/15 text-chart-4">
                  <FileWarning className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle>Inconsistências do ponto tratadas (R05)</CardTitle>
                  {nomeArquivoPonto && <CardDescription>{nomeArquivoPonto}</CardDescription>}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {holerite.inconsistenciasPonto.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma inconsistência encontrada no arquivo de ponto.</p>
              ) : (
                <Alert className="border-chart-4/30 bg-chart-4/10">
                  <AlertDescription className="text-chart-4">
                    <ul className="list-disc space-y-1 pl-4">
                      {holerite.inconsistenciasPonto.map((msg, i) => (
                        <li key={i}>{msg}</li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Ações — calcular holerite */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-1/15 text-chart-1">
              <Calculator className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Calcular holerite</CardTitle>
              <CardDescription>
                Informe o empregado e (opcionalmente) o arquivo de ponto do mês. O motor apura o ponto
                tratando erros de marcação sem quebrar (R05) e calcula cada verba com a regra explicada.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="matricula">Matrícula</Label>
              <Input id="matricula" value={form.matricula} onChange={(e) => setForm({ ...form, matricula: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nome">Nome</Label>
              <Input id="nome" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="competencia">Competência (AAAA-MM)</Label>
              <Input id="competencia" placeholder="2026-07" value={form.competencia} onChange={(e) => setForm({ ...form, competencia: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="salario">Salário base (R$)</Label>
              <Input id="salario" value={form.salarioBase} onChange={(e) => setForm({ ...form, salarioBase: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Regime</Label>
              <Select value={form.regime} onValueChange={(v) => setForm({ ...form, regime: v as Regime })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="CLT">CLT</SelectItem>
                  <SelectItem value="ESTATUTARIO">Estatutário</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dependentes">Dependentes (IRRF)</Label>
              <Input id="dependentes" value={form.dependentes} onChange={(e) => setForm({ ...form, dependentes: e.target.value })} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="ponto">Arquivo de ponto (marcações do mês) — opcional, .txt</Label>
            <Input id="ponto" ref={arquivo} type="file" accept=".txt,text/plain" className="max-w-sm" />
            <p className="text-xs text-muted-foreground">
              Sem arquivo, o cálculo usa 0h apuradas (só salário base). Formato esperado, 1 dia por linha:{" "}
              <code className="rounded bg-muted px-1.5 py-0.5 font-mono">{EXEMPLO_PONTO.split("\n")[1]}</code>
            </p>
          </div>

          <div className="flex gap-2">
            <Button onClick={calcular} disabled={calculando}>
              <Calculator className="h-4 w-4" />
              {calculando ? "Calculando..." : "Calcular holerite"}
            </Button>
            <Button variant="outline" onClick={preencherExemplo} type="button">Preencher exemplo</Button>
          </div>

          {erro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Não foi possível calcular</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Ações — alteração salarial (R08) */}
      <Card>
        <CardHeader>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
              <History className="h-5 w-5" />
            </div>
            <div>
              <CardTitle>Alteração salarial retroativa — versionamento (R08)</CardTitle>
              <CardDescription>
                Registrar uma mudança de salário com competência de vigência no passado grava a trilha
                (histórico) e o audit_log — nada é sobrescrito sem rastro. Empregado precisa já existir
                (calcule ao menos um holerite antes).
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label>Matrícula</Label>
              <Input
                value={formAlteracao.matricula}
                onChange={(e) => {
                  const matricula = e.target.value;
                  setFormAlteracao({ ...formAlteracao, matricula });
                  carregarHistorico(matricula);
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Salário novo (R$)</Label>
              <Input placeholder="3500,00" value={formAlteracao.salarioNovo} onChange={(e) => setFormAlteracao({ ...formAlteracao, salarioNovo: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Competência de vigência</Label>
              <Input placeholder="2026-05" value={formAlteracao.competenciaVigencia} onChange={(e) => setFormAlteracao({ ...formAlteracao, competenciaVigencia: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Motivo</Label>
              <Input placeholder="Reajuste CCT 2026" value={formAlteracao.motivo} onChange={(e) => setFormAlteracao({ ...formAlteracao, motivo: e.target.value })} />
            </div>
          </div>
          <Button onClick={registrarAlteracao} disabled={enviandoAlteracao || !formAlteracao.matricula}>
            {enviandoAlteracao ? "Gravando..." : "Registrar alteração"}
          </Button>

          {erroAlteracao && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Alteração NÃO gravada</AlertTitle>
              <AlertDescription>{erroAlteracao}</AlertDescription>
            </Alert>
          )}

          {ultimaAlteracao && (
            <Alert className="border-chart-2/30 bg-chart-2/10">
              <AlertTitle className="text-chart-2">
                Alteração gravada — empregado atualizado + trilha + audit_log.
              </AlertTitle>
              <AlertDescription>
                {ultimaAlteracao.empregado.nome}: {brl(ultimaAlteracao.salarioAnterior)} → {brl(ultimaAlteracao.salarioNovo)}, vigente a partir de {ultimaAlteracao.competenciaVigencia}.
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2 border-t pt-4">
            <h3 className="text-sm font-medium">Consultar salário vigente numa competência</h3>
            <p className="text-xs text-muted-foreground">
              Prova o versionamento funcional: o sistema resolve o valor correto pra qualquer competência, não só grava um log.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Input className="w-[160px]" placeholder="2026-01" value={competenciaConsulta} onChange={(e) => setCompetenciaConsulta(e.target.value)} />
              <Button variant="outline" onClick={consultarSalario} disabled={consultando || !formAlteracao.matricula || !competenciaConsulta}>
                <Search className="h-4 w-4" />
                {consultando ? "Consultando..." : "Consultar"}
              </Button>
              {salarioConsultado !== undefined && (
                <Badge variant="secondary" className="px-3 py-1.5 text-sm font-normal">
                  Salário vigente em {competenciaConsulta}: <strong className="ml-1 font-mono">{brl(salarioConsultado)}</strong>
                </Badge>
              )}
            </div>
            {erroConsulta && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{erroConsulta}</AlertDescription>
              </Alert>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
