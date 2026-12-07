"use client";
// R46 — Avaliação comportamental (perfil DISC), escopo ampliado R43+: R10 é avaliação de
// desempenho genérica; DISC é um instrumento comportamental específico (forced-choice — cada
// bloco tem 4 afirmações, uma por letra D/I/S/C; o respondente escolhe a que "mais" e a que
// "menos" o descreve). Pontuação e perfil primário calculados a partir das respostas reais
// (calcularPontuacaoDisc/determinarPerfilPrimario em motor.ts) — nunca hardcoded.
import { useEffect, useState } from "react";
import { AlertCircle, ClipboardList, UserCheck } from "lucide-react";
import type { AvaliacaoDisc, EmpregadoResumo, LetraDisc, RespostaBlocoDisc } from "@gestao/types";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const ROTULO_LETRA: Record<LetraDisc, string> = { D: "Dominância", I: "Influência", S: "Estabilidade", C: "Conformidade" };
const COR_LETRA: Record<LetraDisc, string> = { D: "bg-destructive/15 text-destructive border-destructive/30", I: "bg-chart-4/15 text-chart-4 border-chart-4/30", S: "bg-chart-2/15 text-chart-2 border-chart-2/30", C: "bg-chart-1/15 text-chart-1 border-chart-1/30" };

// Instrumento (conteúdo de apresentação, não dado de negócio) — 6 blocos forced-choice.
const QUESTIONARIO: { texto: string; letra: LetraDisc }[][] = [
  [{ texto: "Decidido(a)", letra: "D" }, { texto: "Entusiasmado(a)", letra: "I" }, { texto: "Paciente", letra: "S" }, { texto: "Preciso(a)", letra: "C" }],
  [{ texto: "Direto(a)", letra: "D" }, { texto: "Sociável", letra: "I" }, { texto: "Constante", letra: "S" }, { texto: "Cauteloso(a)", letra: "C" }],
  [{ texto: "Competitivo(a)", letra: "D" }, { texto: "Persuasivo(a)", letra: "I" }, { texto: "Cooperativo(a)", letra: "S" }, { texto: "Sistemático(a)", letra: "C" }],
  [{ texto: "Assertivo(a)", letra: "D" }, { texto: "Expressivo(a)", letra: "I" }, { texto: "Leal", letra: "S" }, { texto: "Analítico(a)", letra: "C" }],
  [{ texto: "Ousado(a)", letra: "D" }, { texto: "Otimista", letra: "I" }, { texto: "Previsível", letra: "S" }, { texto: "Criterioso(a)", letra: "C" }],
  [{ texto: "Independente", letra: "D" }, { texto: "Comunicativo(a)", letra: "I" }, { texto: "Calmo(a)", letra: "S" }, { texto: "Detalhista", letra: "C" }],
];

export default function DiscPage() {
  const [empregados, setEmpregados] = useState<EmpregadoResumo[]>([]);
  const [avaliacoes, setAvaliacoes] = useState<AvaliacaoDisc[]>([]);
  const [empregadoId, setEmpregadoId] = useState("");
  const [respostas, setRespostas] = useState<Record<number, { mais?: LetraDisc; menos?: LetraDisc }>>({});
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string>();

  async function carregarTudo() {
    try {
      const [rEmp, rAval] = await Promise.all([
        fetch("/api/autoatendimento/empregados").then((r) => r.json()),
        fetch("/api/disc/avaliacoes").then((r) => r.json()),
      ]);
      if (rEmp.ok) setEmpregados(rEmp.data);
      if (rAval.ok) setAvaliacoes(rAval.data);
    } catch { /* API fora do ar; usuário já vê o erro ao tentar uma ação */ }
  }

  useEffect(() => { carregarTudo(); }, []);

  function escolher(blocoIndex: number, tipo: "mais" | "menos", letra: LetraDisc) {
    setRespostas((atual) => ({ ...atual, [blocoIndex]: { ...atual[blocoIndex], [tipo]: letra } }));
  }

  const todasRespondidas = QUESTIONARIO.every((_, idx) => respostas[idx]?.mais && respostas[idx]?.menos && respostas[idx].mais !== respostas[idx].menos);

  async function enviarAvaliacao() {
    setErro(undefined);
    setEnviando(true);
    try {
      const payload: RespostaBlocoDisc[] = QUESTIONARIO.map((_, idx) => ({ blocoIndex: idx, maisLetra: respostas[idx].mais!, menosLetra: respostas[idx].menos! }));
      const r = await fetch("/api/disc/avaliacoes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empregadoId, respostas: payload }),
      });
      const j = await r.json();
      if (!j.ok) setErro(j.error?.mensagem);
      else {
        setEmpregadoId("");
        setRespostas({});
        await carregarTudo();
      }
    } catch {
      setErro("API indisponível. Rode: npm run dev --workspace apps/api");
    } finally { setEnviando(false); }
  }

  const kpis = [
    { label: "Avaliações aplicadas", valor: String(avaliacoes.length), icon: ClipboardList },
    { label: "Empregados avaliados", valor: String(new Set(avaliacoes.map((a) => a.empregado.id)).size), icon: UserCheck },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-chart-3/15 text-chart-3">
          <ClipboardList className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Escopo ampliado · R46</p>
          <h1 className="text-2xl font-semibold tracking-tight">Avaliação comportamental (perfil DISC)</h1>
          <p className="text-muted-foreground text-sm max-w-2xl">
            Para cada bloco, escolha a afirmação que <strong className="text-foreground">mais</strong> e a que{" "}
            <strong className="text-foreground">menos</strong> te descreve. Pontuação e perfil calculados a partir das respostas.
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-2">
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

      {/* Avaliações aplicadas */}
      <Card>
        <CardHeader>
          <CardTitle>Avaliações aplicadas</CardTitle>
        </CardHeader>
        <CardContent>
          {avaliacoes.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma avaliação ainda — aplique uma abaixo.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Empregado</TableHead>
                  <TableHead>Perfil primário</TableHead>
                  <TableHead className="text-right">D</TableHead>
                  <TableHead className="text-right">I</TableHead>
                  <TableHead className="text-right">S</TableHead>
                  <TableHead className="text-right">C</TableHead>
                  <TableHead>Aplicada em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {avaliacoes.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{a.empregado.nome} <span className="text-xs text-muted-foreground">({a.empregado.matricula})</span></TableCell>
                    <TableCell>
                      <span className="inline-flex gap-1">
                        {a.perfilPrimario.split("").map((l) => (
                          <Badge key={l} variant="outline" className={COR_LETRA[l as LetraDisc]}>{l}</Badge>
                        ))}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono">{a.pontuacao.D}</TableCell>
                    <TableCell className="text-right font-mono">{a.pontuacao.I}</TableCell>
                    <TableCell className="text-right font-mono">{a.pontuacao.S}</TableCell>
                    <TableCell className="text-right font-mono">{a.pontuacao.C}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(a.aplicadaEm).toLocaleDateString("pt-BR")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Aplicar avaliação */}
      <Card>
        <CardHeader>
          <CardTitle>Aplicar avaliação</CardTitle>
          <CardDescription>Legenda: D — {ROTULO_LETRA.D}, I — {ROTULO_LETRA.I}, S — {ROTULO_LETRA.S}, C — {ROTULO_LETRA.C}.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-1.5 max-w-sm">
            <Label>Empregado</Label>
            <Select value={empregadoId} onValueChange={setEmpregadoId}>
              <SelectTrigger className="w-full"><SelectValue placeholder="Selecione..." /></SelectTrigger>
              <SelectContent>
                {empregados.map((e) => <SelectItem key={e.id} value={e.id}>{e.nome} ({e.matricula})</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-4">
            {QUESTIONARIO.map((bloco, blocoIndex) => (
              <div key={blocoIndex} className="rounded-lg border p-3">
                <p className="mb-2 text-xs font-medium text-muted-foreground">Bloco {blocoIndex + 1}</p>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Afirmação</TableHead>
                      <TableHead className="text-center w-20">Mais</TableHead>
                      <TableHead className="text-center w-20">Menos</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bloco.map((op) => (
                      <TableRow key={op.letra}>
                        <TableCell className="text-sm">{op.texto}</TableCell>
                        <TableCell className="text-center">
                          <input
                            type="radio"
                            name={`mais-${blocoIndex}`}
                            checked={respostas[blocoIndex]?.mais === op.letra}
                            onChange={() => escolher(blocoIndex, "mais", op.letra)}
                          />
                        </TableCell>
                        <TableCell className="text-center">
                          <input
                            type="radio"
                            name={`menos-${blocoIndex}`}
                            checked={respostas[blocoIndex]?.menos === op.letra}
                            onChange={() => escolher(blocoIndex, "menos", op.letra)}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                {respostas[blocoIndex]?.mais && respostas[blocoIndex]?.menos && respostas[blocoIndex].mais === respostas[blocoIndex].menos && (
                  <p className={cn("mt-1 text-xs text-destructive")}>Escolha afirmações diferentes para "mais" e "menos".</p>
                )}
              </div>
            ))}
          </div>

          <Button onClick={enviarAvaliacao} disabled={enviando || !empregadoId || !todasRespondidas}>
            {enviando ? "Enviando..." : "Enviar avaliação"}
          </Button>
          {empregados.length === 0 && (
            <p className="text-xs text-muted-foreground">Nenhum empregado cadastrado ainda — cadastre um em <strong className="text-foreground">Folha de pagamento</strong> primeiro.</p>
          )}
          {erro && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Falha ao enviar</AlertTitle>
              <AlertDescription>{erro}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
