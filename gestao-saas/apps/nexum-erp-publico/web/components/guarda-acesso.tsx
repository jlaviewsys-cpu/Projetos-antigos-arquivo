"use client";
// R32 — bloqueia o módulo para perfis sem permissão: "Acesso Negado" na tela, além do item já
// sumir da sidebar (perfilPermiteModulo em ambos os lugares).
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ShieldX } from "lucide-react";
import { ROTULO_PAPEL, perfilPermiteModulo, usePapelAcesso } from "@/lib/perfil-acesso";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function GuardaAcesso({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [papel] = usePapelAcesso();

  if (perfilPermiteModulo(papel, pathname)) return <>{children}</>;

  return (
    <Card className="border-destructive/40">
      <CardHeader className="items-center text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/15 text-destructive">
          <ShieldX className="h-6 w-6" />
        </div>
        <CardTitle>Acesso negado</CardTitle>
        <CardDescription>
          O perfil <strong className="text-foreground">{ROTULO_PAPEL[papel]}</strong> não tem permissão para acessar este módulo.
          Troque o perfil no seletor do topo da página para continuar.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
