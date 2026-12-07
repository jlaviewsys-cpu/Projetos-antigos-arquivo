// components/status-breakdown.tsx — barra empilhada de status (bom/atenção/crítico) para um
// domínio (processos, licitações, integrações). Cor por tom semântico, nunca por índice —
// reaproveita os mesmos tokens já usados no resto do app (chart-2/chart-1/destructive), então
// segue claro/escuro automaticamente. Cada segmento sempre vem com rótulo + número ao lado
// (nunca só a cor) — texto explica, cor reforça.
type Tom = "good" | "warning" | "critical";

interface Segmento {
  label: string;
  valor: number;
  tom: Tom;
}

const COR_BARRA: Record<Tom, string> = {
  good: "bg-chart-2",
  warning: "bg-chart-1",
  critical: "bg-destructive",
};

const COR_PONTO: Record<Tom, string> = {
  good: "bg-chart-2",
  warning: "bg-chart-1",
  critical: "bg-destructive",
};

export function StatusBreakdown({ titulo, segmentos }: { titulo: string; segmentos: Segmento[] }) {
  const total = segmentos.reduce((s, seg) => s + seg.valor, 0);
  const comValor = segmentos.filter((s) => s.valor > 0);

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-medium text-foreground">{titulo}</span>
        <span className="text-muted-foreground">{total} no total</span>
      </div>

      {total === 0 ? (
        <div className="h-2 rounded-full bg-muted" />
      ) : (
        <div className="flex h-2 gap-0.5">
          {comValor.map((seg) => (
            <div
              key={seg.label}
              className={`h-full rounded-full ${COR_BARRA[seg.tom]}`}
              style={{ width: `${(seg.valor / total) * 100}%` }}
              title={`${seg.label}: ${seg.valor}`}
            />
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {segmentos.map((seg) => (
          <div key={seg.label} className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${COR_PONTO[seg.tom]}`} />
            {seg.label}
            <span className="font-mono font-medium text-foreground">{seg.valor}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
