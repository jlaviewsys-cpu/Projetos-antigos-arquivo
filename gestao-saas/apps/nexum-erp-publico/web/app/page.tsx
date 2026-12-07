"use client";
// Visão geral — painel operacional do sistema (não é status de desenvolvimento do projeto).
// Todos os KPIs e pendências abaixo vêm de dados reais gravados pelos módulos (empenhos,
// patrimônio, eSocial, SIAFEM, conferência fiscal) — nada hardcoded (cláusula 5.5). Se o
// tenant estiver vazio (instalação nova), os KPIs aparecem zerados normalmente.
import { useEffect, useState } from "react";
import Link from "next/link";
import type {
  ContratoDetalhado,
  Empenho,
  IndicadoresProvisao,
  IndicadoresR25,
  Licitacao,
  NotaFiscal,
  Processo,
  ResultadoConferencia,
} from "@gestao/types";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Boxes,
  Briefcase,
  CalendarOff,
  ClipboardList,
  CheckCircle2,
  ClipboardCheck,
  FileClock,
  FileSignature,
  FileStack,
  Gavel,
  HeartHandshake,
  LineChart,
  LandmarkIcon,
  PlaneTakeoff,
  Radio,
  ReceiptText,
  GitBranch,
  Plug,
  ScrollText,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
  Wallet2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { BarCompare } from "@/components/bar-compare";
import { StatusBreakdown } from "@/components/status-breakdown";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

interface EventoEsocial {
  id: string;
  status: "gerado" | "enviado" | "processado" | "rejeitado";
}
interface StatusSiafem {
  id: string;
  status: "enviado" | "retorno_ok" | "retorno_erro";
}

const modulos = [
  {
    href: "/folha",
    titulo: "Folha de pagamento",
    requisito: "R01/R05/R08",
    descricao: "Parametriza CCT/ACT, importa ponto com erros, calcula o holerite com cada verba explicada e versiona alterações salariais retroativas.",
    icon: Wallet2,
    cor: "text-chart-1",
  },
  {
    href: "/certidao-tempo-servico",
    titulo: "Certidão de tempo de serviço",
    requisito: "R02",
    descricao: "Contagem de tempo de serviço integrada ao módulo de frequência — dias de ausência injustificada não contam para o tempo.",
    icon: ScrollText,
    cor: "text-chart-1",
  },
  {
    href: "/ferias",
    titulo: "Férias e provisões",
    requisito: "R07",
    descricao: "Registra o acúmulo mensal de provisão e programa férias — o pagamento é bloqueado se a provisão acumulada não cobrir o valor.",
    icon: PlaneTakeoff,
    cor: "text-chart-3",
  },
  {
    href: "/ausencias",
    titulo: "Ausências e benefícios",
    requisito: "R11",
    descricao: "Registra ausências e calcula o impacto no benefício mensal — a regra de quais tipos descontam é parametrizável, com resultado ao vivo.",
    icon: CalendarOff,
    cor: "text-chart-4",
  },
  {
    href: "/orcamento",
    titulo: "Cenário orçamentário",
    requisito: "R16/R17",
    descricao: "Orçamento anual, rolling forecast (Orçado × Realizado × Previsto) e workflow de bloqueio/reserva orçamentária para solicitações de compra.",
    icon: LandmarkIcon,
    cor: "text-chart-3",
  },
  {
    href: "/viabilidade",
    titulo: "Viabilidade econômica",
    requisito: "R19",
    descricao: "Premissas de investimento (aporte, fluxos de caixa, TMA) e cálculo de VPL, TIR e Payback simples/descontado.",
    icon: TrendingUp,
    cor: "text-chart-2",
  },
  {
    href: "/contratos",
    titulo: "Contratos",
    requisito: "R23",
    descricao: "Reajuste por índice (IPC-FIPE), marcos contratuais e alerta de vencimento parametrizável.",
    icon: FileClock,
    cor: "text-chart-4",
  },
  {
    href: "/conciliacao",
    titulo: "Conciliação bancária",
    requisito: "R18",
    descricao: "Importa um extrato OFX desconhecido e categoriza os lançamentos automaticamente.",
    icon: LandmarkIcon,
    cor: "text-chart-2",
  },
  {
    href: "/siafem",
    titulo: "SIAFEM / SIGEFE",
    requisito: "R27",
    descricao: "Monitor de envio e retorno da liquidação de despesa (fluxo simulado, conforme o edital).",
    icon: Radio,
    cor: "text-chart-3",
  },
  {
    href: "/esocial",
    titulo: "eSocial",
    requisito: "R03 / R15",
    descricao: "Gera, assina digitalmente (e-CNPJ A1) e envia os eventos S-2220 e S-2300 à homologação.",
    icon: FileSignature,
    cor: "text-chart-4",
  },
  {
    href: "/r22",
    titulo: "Liquidação integrada",
    requisito: "R22",
    descricao: "Liquidar a NF de um bem permanente dispara, na mesma transação, baixa de empenho, lançamento contábil e incorporação patrimonial.",
    icon: ReceiptText,
    cor: "text-chart-5",
  },
  {
    href: "/r20",
    titulo: "Conferência fiscal",
    requisito: "R20",
    descricao: "Triplo check (pedido × nota fiscal × recebimento) — divergência de quantidade ou valor bloqueia a liquidação.",
    icon: ClipboardCheck,
    cor: "text-chart-3",
  },
  {
    href: "/r25",
    titulo: "Dashboard de liquidações",
    requisito: "R25",
    descricao: "Indicadores macro calculados no backend, com drill-down até a nota fiscal, o empenho e o bem incorporado.",
    icon: BarChart3,
    cor: "text-chart-2",
  },
];

const modulosAmpliados = [
  {
    href: "/licitacao",
    titulo: "Licitação e pregão eletrônico",
    requisito: "R43",
    descricao: "O órgão conduzindo sua própria licitação: edital com itens, sessão de lances, ata, homologação e adjudicação.",
    icon: Gavel,
    cor: "text-chart-5",
  },
  {
    href: "/autoatendimento",
    titulo: "Portal de autoatendimento",
    requisito: "R48",
    descricao: "Colaborador registra a solicitação, gestor decide — segregação de funções: quem solicitou nunca decide a própria solicitação.",
    icon: UserCheck,
    cor: "text-chart-1",
  },
  {
    href: "/workflow",
    titulo: "Motor de workflow",
    requisito: "R50",
    descricao: "Defina um fluxo com etapas em ordem e instancie contra qualquer entidade de qualquer módulo — reutilizável, não é mais um bloqueio por módulo.",
    icon: GitBranch,
    cor: "text-chart-2",
  },
  {
    href: "/integracoes",
    titulo: "Motor de integrações",
    requisito: "R51",
    descricao: "Cadastre um conector (webhook ou simulado) e execute com payload arbitrário — arquitetura plugável, novo tipo não exige nova tela.",
    icon: Plug,
    cor: "text-chart-3",
  },
  {
    href: "/grc",
    titulo: "GRC — governança e compliance",
    requisito: "R52",
    descricao: "Portal do fornecedor (habilitação por CND válida) e trilha de auditoria transversal numa mesma tela.",
    icon: ShieldCheck,
    cor: "text-chart-4",
  },
  {
    href: "/protocolo",
    titulo: "Protocolo e tramitação",
    requisito: "R53",
    descricao: "Autuação com numeração automática, tramitação entre setores e controle de prazo calculado em tempo real.",
    icon: FileStack,
    cor: "text-chart-5",
  },
  {
    href: "/recrutamento",
    titulo: "Recrutamento e seleção",
    requisito: "R44",
    descricao: "Fluxo vaga → inscrição → triagem → seleção → admissão, com máquina de estados que bloqueia pular etapa.",
    icon: Briefcase,
    cor: "text-chart-1",
  },
  {
    href: "/carreira",
    titulo: "Carreira e mobilidade",
    requisito: "R45",
    descricao: "Planos de carreira com progressão calculada pelo tempo real no nível, e mobilidade (troca de setor) sem mexer em salário.",
    icon: Users,
    cor: "text-chart-2",
  },
  {
    href: "/disc",
    titulo: "Avaliação DISC",
    requisito: "R46",
    descricao: "Instrumento forced-choice — pontuação e perfil comportamental calculados a partir das respostas reais.",
    icon: ClipboardList,
    cor: "text-chart-3",
  },
  {
    href: "/beneficios",
    titulo: "Benefícios específicos",
    requisito: "R47",
    descricao: "Auxílio creche, assistência médica, estágio e SST — status de vigência calculado ao vivo.",
    icon: HeartHandshake,
    cor: "text-chart-4",
  },
  {
    href: "/preditivo",
    titulo: "Dashboards preditivos",
    requisito: "R49",
    descricao: "Regressão linear sobre série histórica arbitrária, projetando períodos futuros e classificando a tendência.",
    icon: LineChart,
    cor: "text-chart-1",
  },
];

export default function Home() {
  const [empenhos, setEmpenhos] = useState<Empenho[]>([]);
  const [indicadoresR25, setIndicadoresR25] = useState<IndicadoresR25 | null>(null);
  const [indicadoresProvisao, setIndicadoresProvisao] = useState<IndicadoresProvisao | null>(null);
  const [notasPendentes, setNotasPendentes] = useState<NotaFiscal[]>([]);
  const [conferencias, setConferencias] = useState<ResultadoConferencia[]>([]);
  const [eventosEsocial, setEventosEsocial] = useState<EventoEsocial[]>([]);
  const [statusSiafem, setStatusSiafem] = useState<StatusSiafem[]>([]);
  const [contratosEmAlerta, setContratosEmAlerta] = useState<ContratoDetalhado[]>([]);
  const [processos, setProcessos] = useState<Processo[]>([]);
  const [licitacoes, setLicitacoes] = useState<Licitacao[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const hoje = new Date().toISOString().slice(0, 10);
        const [
          rEmpenhos,
          rLiquidacoes,
          rProvisoes,
          rNotas,
          rConferencias,
          rEsocial,
          rSiafem,
          rContratos,
          rProcessos,
          rLicitacoes,
        ] = await Promise.all([
          fetch("/api/r22/empenhos").then((r) => r.json()),
          fetch("/api/r22/liquidacoes").then((r) => r.json()),
          fetch("/api/folha/ferias/provisoes").then((r) => r.json()),
          fetch("/api/r22/notas?pendentes=true").then((r) => r.json()),
          fetch("/api/r22/recebimentos").then((r) => r.json()),
          fetch("/api/esocial/eventos").then((r) => r.json()),
          fetch("/api/siafem/monitor").then((r) => r.json()),
          fetch(`/api/contratos/alertas/vencimento?dataReferencia=${hoje}`).then((r) => r.json()),
          fetch("/api/protocolo/processos").then((r) => r.json()),
          fetch("/api/licitacao").then((r) => r.json()),
        ]);
        if (rEmpenhos.ok) setEmpenhos(rEmpenhos.data);
        if (rLiquidacoes.ok) setIndicadoresR25(rLiquidacoes.data.indicadores);
        if (rProvisoes.ok) setIndicadoresProvisao(rProvisoes.data.indicadores);
        if (rNotas.ok) setNotasPendentes(rNotas.data);
        if (rConferencias.ok) setConferencias(rConferencias.data);
        if (rEsocial.ok) setEventosEsocial(rEsocial.data);
        if (rSiafem.ok) setStatusSiafem(rSiafem.data);
        if (rContratos.ok) setContratosEmAlerta(rContratos.data.filter((c: ContratoDetalhado) => c.emAlerta));
        if (rProcessos.ok) setProcessos(rProcessos.data);
        if (rLicitacoes.ok) setLicitacoes(rLicitacoes.data);
      } catch { /* API fora do ar; os KPIs ficam zerados */ }
    })();
  }, []);

  const saldoDisponivel = empenhos.reduce((s, e) => s + e.saldo, 0);
  const empenhosAtivos = empenhos.filter((e) => e.saldo > 0).length;
  const divergentes = conferencias.filter((c) => c.divergente);
  const rejeitadosEsocial = eventosEsocial.filter((e) => e.status === "rejeitado");
  const aguardandoSiafem = statusSiafem.filter((s) => s.status === "enviado");
  const erroSiafem = statusSiafem.filter((s) => s.status === "retorno_erro");

  const kpis = [
    { label: "Saldo de empenhos disponível", valor: brl(saldoDisponivel), nota: `${empenhosAtivos} empenho${empenhosAtivos === 1 ? "" : "s"} ativo${empenhosAtivos === 1 ? "" : "s"}`, icon: Wallet2 },
    { label: "Total liquidado", valor: brl(indicadoresR25?.totalLiquidado ?? 0), nota: `${indicadoresR25?.quantidadeLiquidacoes ?? 0} liquidação(ões)`, icon: ReceiptText },
    { label: "Patrimônio incorporado", valor: brl(indicadoresR25?.totalPatrimonial ?? 0), nota: `${indicadoresR25?.quantidadeBens ?? 0} bem(ns) tombado(s)`, icon: Boxes },
    { label: "Provisão de férias", valor: brl(indicadoresProvisao?.totalProvisionado ?? 0), nota: `${indicadoresProvisao?.quantidadeEmpregados ?? 0} colaborador(es)`, icon: PlaneTakeoff },
    { label: "Notas fiscais pendentes", valor: String(notasPendentes.length), nota: "aguardando recebimento/liquidação", icon: FileClock },
    { label: "Contratos em alerta", valor: String(contratosEmAlerta.length), nota: "vencimento próximo ou vencido", icon: FileSignature },
  ];

  // Panorama financeiro — magnitude comparável entre os quatro números acima que são valores
  // monetários. Zero se a API ainda não respondeu (nada inventado, só ainda não carregou).
  const panoramaFinanceiro = [
    { label: "Saldo de empenhos disponível", value: saldoDisponivel, tone: 1 as const },
    { label: "Total liquidado", value: indicadoresR25?.totalLiquidado ?? 0, tone: 2 as const },
    { label: "Patrimônio incorporado", value: indicadoresR25?.totalPatrimonial ?? 0, tone: 3 as const },
    { label: "Provisão de férias", value: indicadoresProvisao?.totalProvisionado ?? 0, tone: 4 as const },
  ];

  // Saúde operacional — mesmo formato (bom/atenção/crítico) em quatro frentes diferentes do
  // sistema, pra dar a leitura de "como está a operação" num só olhar.
  const processosAbertos = processos.filter((p) => p.status === "ABERTO" || p.status === "EM_TRAMITACAO");
  const saudeProcessos = [
    { label: "No prazo", valor: processosAbertos.filter((p) => p.statusPrazo === "DENTRO_DO_PRAZO").length, tom: "good" as const },
    { label: "Próximo do vencimento", valor: processosAbertos.filter((p) => p.statusPrazo === "PROXIMO_DO_VENCIMENTO").length, tom: "warning" as const },
    { label: "Vencido", valor: processosAbertos.filter((p) => p.statusPrazo === "VENCIDO").length, tom: "critical" as const },
  ];
  const saudeLicitacoes = [
    { label: "Concluída", valor: licitacoes.filter((l) => l.status === "ENCERRADA" || l.status === "HOMOLOGADA" || l.status === "ADJUDICADA").length, tom: "good" as const },
    { label: "Em andamento", valor: licitacoes.filter((l) => l.status === "RASCUNHO" || l.status === "EM_SESSAO").length, tom: "warning" as const },
    { label: "Cancelada", valor: licitacoes.filter((l) => l.status === "CANCELADA").length, tom: "critical" as const },
  ];
  const saudeEsocial = [
    { label: "Processado", valor: eventosEsocial.filter((e) => e.status === "processado").length, tom: "good" as const },
    { label: "Em processamento", valor: eventosEsocial.filter((e) => e.status === "gerado" || e.status === "enviado").length, tom: "warning" as const },
    { label: "Rejeitado", valor: rejeitadosEsocial.length, tom: "critical" as const },
  ];
  const saudeSiafem = [
    { label: "Retorno OK", valor: statusSiafem.filter((s) => s.status === "retorno_ok").length, tom: "good" as const },
    { label: "Aguardando retorno", valor: aguardandoSiafem.length, tom: "warning" as const },
    { label: "Retorno com erro", valor: erroSiafem.length, tom: "critical" as const },
  ];

  const pendencias = [
    ...contratosEmAlerta.map((c) => ({
      texto: `Contrato ${c.numero} — ${c.mensagemAlerta}`,
      detalhe: `${c.fornecedor} — ver detalhe em /contratos`,
    })),
    ...divergentes.map((c) => ({
      texto: `Nota fiscal ${c.nota.numero} com divergência bloqueada`,
      detalhe: `Pedido ${c.pedido.numero} — conferência fiscal (R20) não bateu`,
    })),
    ...rejeitadosEsocial.map((e) => ({
      texto: `Evento eSocial rejeitado`,
      detalhe: `Protocolo ${e.id} — ver detalhe em /esocial`,
    })),
    ...erroSiafem.map((s) => ({
      texto: `Liquidação SIAFEM com retorno de erro`,
      detalhe: `Protocolo ${s.id} — ver detalhe em /siafem`,
    })),
    ...(aguardandoSiafem.length > 0
      ? [{ texto: `${aguardandoSiafem.length} liquidação(ões) aguardando retorno do SIAFEM`, detalhe: "Retorno chega automaticamente — ver /siafem" }]
      : []),
  ];

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Visão geral</p>
        <h1 className="text-2xl font-semibold tracking-tight">GestaoSaaS — gestão previdenciária</h1>
        <p className="text-muted-foreground max-w-2xl">
          Indicadores operacionais do sistema, calculados a partir dos dados reais gravados pelos
          módulos abaixo — escolha um módulo para começar.
        </p>
      </div>

      {/* KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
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

      {/* Panorama financeiro + saúde operacional — visão do órgão como um todo, não só por módulo */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Panorama financeiro</CardTitle>
            <CardDescription>Comparação entre os principais valores monetários gravados no sistema.</CardDescription>
          </CardHeader>
          <CardContent>
            <BarCompare items={panoramaFinanceiro} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Saúde operacional</CardTitle>
            <CardDescription>Situação de prazo e status em processos, licitações e integrações.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <StatusBreakdown titulo="Processos em tramitação (prazo)" segmentos={saudeProcessos} />
            <StatusBreakdown titulo="Licitações" segmentos={saudeLicitacoes} />
            <StatusBreakdown titulo="Eventos eSocial" segmentos={saudeEsocial} />
            <StatusBreakdown titulo="Liquidações SIAFEM" segmentos={saudeSiafem} />
          </CardContent>
        </Card>
      </div>

      {/* Pendências operacionais */}
      <Card>
        <CardHeader>
          <CardTitle>Pendências que precisam de atenção</CardTitle>
          <CardDescription>Divergências, rejeições e retornos pendentes nos módulos de integração.</CardDescription>
        </CardHeader>
        <CardContent>
          {pendencias.length === 0 ? (
            <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
              <CheckCircle2 className="h-4 w-4 text-chart-2" />
              Nenhuma pendência crítica no momento.
            </div>
          ) : (
            <div className="space-y-4">
              {pendencias.map((p, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-chart-4" />
                  <div className="space-y-0.5">
                    <p className="text-sm font-medium text-foreground">{p.texto}</p>
                    <p className="text-xs text-muted-foreground">{p.detalhe}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold tracking-tight">Módulos</h2>
        <Badge variant="secondary" className="font-mono text-xs">{modulos.length} em produção</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {modulos.map((m) => {
          const Icon = m.icon;
          return (
            <Card key={m.href} className="flex flex-col justify-between transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className={cn("flex h-10 w-10 items-center justify-center rounded-lg bg-muted", m.cor)}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <Badge variant="secondary" className="font-mono text-[10px]">{m.requisito}</Badge>
                </div>
                <CardTitle className="pt-2">{m.titulo}</CardTitle>
                <CardDescription>{m.descricao}</CardDescription>
              </CardHeader>
              <CardFooter>
                <Link href={m.href} className={cn(buttonVariants({ variant: "outline" }), "w-full justify-between")}>
                  Acessar
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold tracking-tight">Escopo ampliado (R43+)</h2>
        <Badge variant="secondary" className="font-mono text-xs">{modulosAmpliados.length} em produção</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {modulosAmpliados.map((m) => {
          const Icon = m.icon;
          return (
            <Card key={m.href} className="flex flex-col justify-between transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className={cn("flex h-10 w-10 items-center justify-center rounded-lg bg-muted", m.cor)}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <Badge variant="secondary" className="font-mono text-[10px]">{m.requisito}</Badge>
                </div>
                <CardTitle className="pt-2">{m.titulo}</CardTitle>
                <CardDescription>{m.descricao}</CardDescription>
              </CardHeader>
              <CardFooter>
                <Link href={m.href} className={cn(buttonVariants({ variant: "outline" }), "w-full justify-between")}>
                  Acessar
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </CardFooter>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
