"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { BarChart3, Briefcase, CalendarOff, ChevronRight, ClipboardCheck, ClipboardList, Clock, Database, FileClock, FileSignature, FileStack, Gauge, Gavel, GitBranch, GraduationCap, HandCoins, HeartHandshake, LandmarkIcon, LayoutDashboard, LineChart, PlaneTakeoff, Plug, Radio, ReceiptText, ScrollText, ShieldAlert, ShieldCheck, TrendingUp, UserCheck, Users, Users2, Wallet2 } from "lucide-react";
import { perfilPermiteModulo, usePapelAcesso } from "@/lib/perfil-acesso";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

const grupos = [
  {
    label: "Geral",
    modulos: [
      { href: "/", label: "Visão geral", requisito: undefined as string | undefined, icon: LayoutDashboard },
    ],
  },
  {
    label: "Folha e recursos humanos",
    modulos: [
      { href: "/folha", label: "Folha de pagamento", requisito: "R01/R05/R08", icon: Wallet2 },
      { href: "/jornadas", label: "Jornadas de trabalho", requisito: "R04", icon: Clock },
      { href: "/assinaturas", label: "Assinatura do espelho de ponto", requisito: "R06", icon: FileSignature },
      { href: "/certidao-tempo-servico", label: "Certidão de tempo de serviço", requisito: "R02", icon: ScrollText },
      { href: "/ferias", label: "Férias e provisões", requisito: "R07", icon: PlaneTakeoff },
      { href: "/ausencias", label: "Ausências e benefícios", requisito: "R11", icon: CalendarOff },
      { href: "/autoatendimento", label: "Portal de autoatendimento", requisito: "R48", icon: UserCheck },
      { href: "/recrutamento", label: "Recrutamento e seleção", requisito: "R44", icon: Briefcase },
      { href: "/carreira", label: "Carreira e mobilidade", requisito: "R45", icon: Users },
      { href: "/disc", label: "Avaliação DISC", requisito: "R46", icon: ClipboardList },
      { href: "/beneficios", label: "Benefícios específicos", requisito: "R47", icon: HeartHandshake },
      { href: "/capacitacao", label: "Cursos de capacitação", requisito: "R09", icon: GraduationCap },
      { href: "/avaliacao-desempenho", label: "Avaliação de desempenho", requisito: "R10", icon: ClipboardCheck },
      { href: "/dependentes", label: "Dependentes", requisito: "R13", icon: Users2 },
      { href: "/beneficiarios", label: "Beneficiários e reembolsos", requisito: "R12", icon: HandCoins },
    ],
  },
  {
    label: "Orçamento e financeiro",
    modulos: [
      { href: "/orcamento", label: "Cenário orçamentário", requisito: "R16/R17", icon: LandmarkIcon },
      { href: "/viabilidade", label: "Viabilidade econômica", requisito: "R19", icon: TrendingUp },
      { href: "/contratos", label: "Contratos", requisito: "R23", icon: FileClock },
      { href: "/conciliacao", label: "Conciliação bancária", requisito: "R18", icon: LandmarkIcon },
    ],
  },
  {
    label: "Contabilidade e integrações",
    modulos: [
      { href: "/siafem", label: "SIAFEM", requisito: "R27", icon: Radio },
      { href: "/esocial", label: "eSocial", requisito: "R03/R15", icon: FileSignature },
      { href: "/r22", label: "Liquidação integrada", requisito: "R22", icon: ReceiptText },
      { href: "/r20", label: "Conferência fiscal", requisito: "R20", icon: ClipboardCheck },
      { href: "/r25", label: "Dashboard de liquidações", requisito: "R25", icon: BarChart3 },
      { href: "/bi", label: "API de exportação para BI", requisito: "R24", icon: Database },
      { href: "/paineis", label: "Painéis com filtros salvos", requisito: "R38", icon: LayoutDashboard },
      { href: "/formularios", label: "Formulários", requisito: "R39", icon: ClipboardList },
    ],
  },
  {
    label: "Compras e contratos",
    modulos: [
      { href: "/licitacao", label: "Licitação e pregão", requisito: "R43", icon: Gavel },
      { href: "/protocolo", label: "Protocolo e tramitação", requisito: "R53", icon: FileStack },
    ],
  },
  {
    label: "Governança e plataforma",
    modulos: [
      { href: "/grc", label: "GRC — governança e compliance", requisito: "R52", icon: ShieldCheck },
      { href: "/workflow", label: "Motor de workflow", requisito: "R50", icon: GitBranch },
      { href: "/integracoes", label: "Motor de integrações", requisito: "R51", icon: Plug },
      { href: "/preditivo", label: "Dashboards preditivos", requisito: "R49", icon: LineChart },
      { href: "/lgpd", label: "LGPD — anonimização", requisito: "R30", icon: ShieldAlert },
      { href: "/performance", label: "Log de acessos e desempenho", requisito: "R36", icon: Gauge },
    ],
  },
];

type Modulo = (typeof grupos)[number]["modulos"][number];

/**
 * Um grupo (tópico) da navegação — clicável, abre/recolhe os módulos (subtópicos) dele.
 * Aberto por padrão quando contém a tela atual; senão começa recolhido.
 *
 * A animação é feita em CSS puro (`grid-template-rows`), não com um componente que
 * desmonta o conteúdo quando fechado — isso mantém os ícones dos módulos sempre no DOM,
 * o que é necessário pro modo "recolhido" (ícone) do `Sidebar` inteiro continuar mostrando
 * todos os ícones da trilha independente de qual grupo está aberto/fechado.
 */
function GrupoNav({
  label,
  modulos,
  pathname,
}: {
  label: string;
  modulos: Modulo[];
  pathname: string;
}) {
  const contemAtivo = modulos.some((m) => m.href === pathname);
  const [aberto, setAberto] = useState(contemAtivo);

  return (
    <SidebarGroup>
      <SidebarGroupLabel
        onClick={() => setAberto((v) => !v)}
        className="cursor-pointer select-none"
      >
        {label}
        <ChevronRight
          className={`ml-auto h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${aberto ? "rotate-90" : ""}`}
        />
      </SidebarGroupLabel>
      <div
        className="grid transition-[grid-template-rows] duration-200 ease-out group-data-[collapsible=icon]:!grid-rows-[1fr]"
        style={{ gridTemplateRows: aberto ? "1fr" : "0fr" }}
      >
        <SidebarGroupContent className="overflow-hidden">
          <SidebarMenu>
            {modulos.map((m) => {
              const ativo = pathname === m.href;
              const Icon = m.icon;
              return (
                <SidebarMenuItem key={m.href}>
                  <SidebarMenuButton asChild isActive={ativo} tooltip={m.label}>
                    <Link href={m.href}>
                      <Icon />
                      <span className="min-w-0 flex-1 truncate">{m.label}</span>
                      {m.requisito && (
                        <span className="ml-auto shrink-0 text-[10px] text-muted-foreground group-data-[collapsible=icon]:hidden">
                          {m.requisito}
                        </span>
                      )}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroupContent>
      </div>
    </SidebarGroup>
  );
}

export function AppSidebar() {
  const pathname = usePathname();
  const [papel] = usePapelAcesso();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-sm">
            GS
          </div>
          <div className="flex flex-col leading-none group-data-[collapsible=icon]:hidden">
            <span className="font-semibold text-sm">GestaoSaaS</span>
            <span className="text-xs text-muted-foreground">Gestão previdenciária</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent>
        {grupos.map((grupo) => {
          const modulosPermitidos = grupo.modulos.filter((m) => perfilPermiteModulo(papel, m.href));
          if (modulosPermitidos.length === 0) return null;
          return (
            <GrupoNav key={grupo.label} label={grupo.label} modulos={modulosPermitidos} pathname={pathname} />
          );
        })}
      </SidebarContent>
      <SidebarFooter>
        <div className="px-2 py-1.5 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
          Produto de carteira — Nexum
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
