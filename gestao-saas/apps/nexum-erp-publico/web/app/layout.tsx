import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Newsreader } from "next/font/google";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { cn } from "@/lib/utils";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { PerfilAcessoProvider } from "@/components/perfil-acesso-provider";
import { PerfilAcessoSwitcher } from "@/components/perfil-acesso-switcher";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import "./globals.css";

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
});

export const metadata: Metadata = {
  title: "GestaoSaaS — Gestão previdenciária",
  description: "ERP de gestão previdenciária — produto de carteira Nexum",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={cn("font-sans", GeistSans.variable, GeistMono.variable, newsreader.variable)}
      suppressHydrationWarning
    >
      <body className="antialiased">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <TooltipProvider>
            <PerfilAcessoProvider />
            <SidebarProvider>
              <AppSidebar />
              <SidebarInset>
                <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
                  <SidebarTrigger />
                  <Separator orientation="vertical" className="h-5" />
                  <span className="text-sm font-medium text-muted-foreground">GestaoSaaS</span>
                  <div className="ml-auto flex items-center gap-2">
                    <PerfilAcessoSwitcher />
                    <Separator orientation="vertical" className="h-5" />
                    <ThemeToggle />
                  </div>
                </header>
                <main className="flex-1 space-y-6 p-6">{children}</main>
              </SidebarInset>
            </SidebarProvider>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
