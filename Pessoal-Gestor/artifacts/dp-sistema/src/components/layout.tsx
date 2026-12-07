import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { 
  LayoutDashboard, 
  Building2, 
  Users, 
  Briefcase, 
  Calculator, 
  FileText, 
  Landmark,
  FileSpreadsheet,
  Network,
  FileCheck,
  Umbrella,
  Gift,
  Clock,
  Heart,
  Inbox,
  UserCircle,
  Files,
  Stethoscope,
  GraduationCap,
  ShieldAlert,
  Database,
  LogOut,
  ChevronDown,
  Monitor
} from "lucide-react";
import { useGetMe, useLogout } from "@workspace/api-client-react";
import { useState } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

interface SidebarProps {
  className?: string;
}

interface NavItem {
  name: string;
  href: string;
  icon: any;
  adminOnly?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const navigation: NavSection[] = [
  {
    title: "Geral",
    items: [
      { name: "Painel Inicial", href: "/", icon: LayoutDashboard },
      { name: "Portal do Servidor", href: "/portal", icon: Monitor },
      { name: "Requerimentos", href: "/requerimentos", icon: Inbox },
    ]
  },
  {
    title: "Cadastros",
    items: [
      { name: "Empresas", href: "/empresas", icon: Building2 },
      { name: "Departamentos", href: "/departamentos", icon: Network },
      { name: "Cargos e Funções", href: "/cargos", icon: Briefcase },
      { name: "Funcionários", href: "/funcionarios", icon: Users },
    ]
  },
  {
    title: "Pessoas & RH",
    items: [
      { name: "Ponto e Frequência", href: "/ponto", icon: Clock },
      { name: "Férias", href: "/ferias", icon: Umbrella },
      { name: "Benefícios", href: "/beneficios", icon: Heart },
      { name: "Saúde e Segurança", href: "/sst", icon: Stethoscope },
      { name: "Capacitação", href: "/capacitacao", icon: GraduationCap },
      { name: "Documentos (GED)", href: "/documentos", icon: Files },
    ]
  },
  {
    title: "Folha & Financeiro",
    items: [
      { name: "Folha de Pagamento", href: "/folha", icon: Calculator },
      { name: "13º Salário", href: "/decimo-terceiro", icon: Gift },
      { name: "Integração Contábil", href: "/integracao-contabil", icon: Database },
      { name: "Tabelas e Faixas", href: "/tabelas", icon: FileSpreadsheet },
      { name: "Guias e Impostos", href: "/guias", icon: Landmark },
      { name: "Certidões", href: "/certidoes", icon: FileCheck },
      { name: "Eventos eSocial", href: "/esocial", icon: FileText },
    ]
  },
  {
    title: "Administração",
    items: [
      { name: "Usuários", href: "/usuarios", icon: UserCircle, adminOnly: true },
      { name: "Auditoria", href: "/auditoria", icon: ShieldAlert, adminOnly: true },
    ]
  }
];

export function Sidebar({ className }: SidebarProps) {
  const [location] = useLocation();
  const { data: user } = useGetMe();
  const logoutMutation = useLogout();
  
  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        window.location.href = import.meta.env.BASE_URL?.replace(/\/$/, '') + "/";
      }
    });
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .slice(0, 2)
      .map((n) => n[0])
      .join('')
      .toUpperCase();
  };

  const perfilLabels: Record<string, string> = {
    admin: "Administrador",
    gestor: "Gestor",
    servidor: "Servidor"
  };

  return (
    <div className={cn("flex h-full w-64 flex-col border-r bg-sidebar text-sidebar-foreground", className)}>
      <div className="flex h-16 items-center border-b border-sidebar-border px-6 shrink-0">
        <div className="flex items-center gap-2 font-bold text-lg tracking-tight">
          <div className="flex h-8 w-8 items-center justify-center rounded bg-sidebar-primary text-sidebar-primary-foreground shadow-sm">
            <Calculator className="h-5 w-5" />
          </div>
          <span>DP Master ViewSys</span>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto py-4 scrollbar-thin">
        <div className="flex flex-col gap-6 px-3">
          {navigation.map((section) => {
            const visibleItems = section.items.filter(item => !item.adminOnly || user?.perfil === "admin");
            
            if (visibleItems.length === 0) return null;

            return (
              <div key={section.title}>
                <h4 className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50">
                  {section.title}
                </h4>
                <nav className="grid gap-1">
                  {visibleItems.map((item) => {
                    const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
                    
                    return (
                      <Link key={item.name} href={item.href}>
                        <div
                          className={cn(
                            "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground cursor-pointer group",
                            isActive ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm" : "text-sidebar-foreground/75"
                          )}
                        >
                          <item.icon className={cn(
                            "h-4 w-4 shrink-0 transition-colors", 
                            isActive ? "text-sidebar-primary" : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground/80"
                          )} />
                          <span className="truncate">{item.name}</span>
                        </div>
                      </Link>
                    );
                  })}
                </nav>
              </div>
            );
          })}
        </div>
      </div>
      
      <div className="border-t border-sidebar-border p-4 shrink-0 bg-sidebar">
        <div className="flex items-center gap-3 rounded-md p-2">
          <Avatar className="h-9 w-9 border border-sidebar-border bg-sidebar-accent">
            <AvatarFallback className="bg-transparent text-xs font-medium text-sidebar-foreground">
              {user?.nome ? getInitials(user.nome) : "US"}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col flex-1 min-w-0">
            <span className="font-medium text-sm text-sidebar-foreground truncate" title={user?.nome || "Usuário"}>
              {user?.nome || "Usuário"}
            </span>
            <span className="text-[11px] text-sidebar-foreground/60 truncate">
              {user?.perfil ? perfilLabels[user.perfil] : "Carregando..."}
            </span>
          </div>
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-8 w-8 text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent shrink-0" 
            onClick={handleLogout}
            title="Sair"
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
