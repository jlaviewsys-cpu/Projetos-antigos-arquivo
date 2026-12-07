"use client";
// R32/R33 — seletor de "quem sou eu" no header, mesmo padrão de dado arbitrário informado na
// hora já usado no resto do sistema (sem Supabase Auth ainda — ver R35).
import { ShieldCheck } from "lucide-react";
import type { PapelAcesso } from "@gestao/types";
import { PAPEIS_ACESSO, ROTULO_PAPEL, usePapelAcesso } from "@/lib/perfil-acesso";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function PerfilAcessoSwitcher() {
  const [papel, setPapel] = usePapelAcesso();

  return (
    <Select value={papel} onValueChange={(v) => setPapel(v as PapelAcesso)}>
      <SelectTrigger className="h-8 w-auto gap-1.5 border-none bg-transparent px-2 text-xs shadow-none hover:bg-accent">
        <ShieldCheck className="h-3.5 w-3.5 text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PAPEIS_ACESSO.map((p) => (
          <SelectItem key={p} value={p} className="text-xs">{ROTULO_PAPEL[p]}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
