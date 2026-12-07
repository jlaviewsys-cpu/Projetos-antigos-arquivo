// components/bar-compare.tsx — comparação de valores em barras horizontais, sem SVG nem
// dependência nova. Cor de cada barra vem dos tokens já existentes (bg-chart-N), então
// segue o tema (claro/escuro) automaticamente. Reutilizável em qualquer módulo.
interface ItemBarCompare {
  label: string;
  value: number;
  tone?: 1 | 2 | 3 | 4 | 5;
}

const TOM: Record<number, string> = {
  1: "bg-chart-1",
  2: "bg-chart-2",
  3: "bg-chart-3",
  4: "bg-chart-4",
  5: "bg-chart-5",
};

export function BarCompare({ items, format }: { items: ItemBarCompare[]; format?: (v: number) => string }) {
  const max = Math.max(1, ...items.map((i) => Math.abs(i.value)));
  const fmt = format ?? ((v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));

  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={item.label} className="space-y-1">
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-muted-foreground">{item.label}</span>
            <span className="font-mono font-medium text-foreground">{fmt(item.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-muted overflow-hidden">
            <div
              className={`h-full rounded-full ${TOM[item.tone ?? ((i % 5) + 1)]}`}
              style={{ width: `${(Math.abs(item.value) / max) * 100}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
