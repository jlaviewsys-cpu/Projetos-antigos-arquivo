"use client";
// components/line-chart-preditivo.tsx — gráfico de linha histórico × projetado, sem
// biblioteca nova (SVG puro), seguindo o mesmo padrão do bar-compare.tsx: cores vêm dos
// tokens já existentes (--chart-1, --chart-3), então acompanham o tema claro/escuro sozinhas.
// Histórico = traço sólido (chart-1); Projetado = traço tracejado (chart-3) — a diferença de
// estilo de linha é a codificação primária, a cor é só reforço (nunca a única pista).
import { useState } from "react";
import type { PontoSerie } from "@gestao/types";

interface LineChartPreditivoProps {
  historico: PontoSerie[];
  projetado: PontoSerie[];
  format?: (v: number) => string;
}

const LARGURA = 640;
const ALTURA = 140;
const MARGEM = { topo: 12, base: 24, esquerda: 28, direita: 28 };

export function LineChartPreditivo({ historico, projetado, format }: LineChartPreditivoProps) {
  const [hover, setHover] = useState<{ index: number; x: number; y: number } | null>(null);
  const fmt = format ?? ((v: number) => v.toLocaleString("pt-BR"));

  const todos = [...historico, ...projetado];
  if (todos.length === 0) return null;

  const valores = todos.map((p) => p.valor);
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const folga = (max - min) * 0.15 || Math.abs(max) * 0.1 || 1;
  const yMin = min - folga;
  const yMax = max + folga;

  const larguraUtil = LARGURA - MARGEM.esquerda - MARGEM.direita;
  const alturaUtil = ALTURA - MARGEM.topo - MARGEM.base;
  const n = todos.length;
  const x = (i: number) => MARGEM.esquerda + (n === 1 ? larguraUtil / 2 : (i / (n - 1)) * larguraUtil);
  const y = (v: number) => MARGEM.topo + alturaUtil - ((v - yMin) / (yMax - yMin)) * alturaUtil;

  const pontosHist = historico.map((p, i) => ({ ...p, cx: x(i), cy: y(p.valor) }));
  const pontosProj = projetado.map((p, i) => {
    const idx = historico.length + i;
    return { ...p, cx: x(idx), cy: y(p.valor) };
  });

  const linhaHist = pontosHist.map((p) => `${p.cx},${p.cy}`).join(" ");
  // a linha projetada começa no último ponto histórico, pra não ter buraco no gráfico
  const ultimoHist = pontosHist[pontosHist.length - 1];
  const linhaProj = [ultimoHist, ...pontosProj].map((p) => `${p.cx},${p.cy}`).join(" ");

  const gridY = [yMin + (yMax - yMin) * 0.25, yMin + (yMax - yMin) * 0.75];
  const pontosComTipo = [...pontosHist.map((p) => ({ ...p, tipo: "Histórico" as const })), ...pontosProj.map((p) => ({ ...p, tipo: "Projetado" as const }))];

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <svg width="16" height="8"><line x1="0" y1="4" x2="16" y2="4" stroke="var(--chart-1)" strokeWidth="2" /></svg>
          Histórico
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg width="16" height="8"><line x1="0" y1="4" x2="16" y2="4" stroke="var(--chart-3)" strokeWidth="2" strokeDasharray="4 3" /></svg>
          Projetado
        </span>
      </div>

      <div className="relative">
        <svg viewBox={`0 0 ${LARGURA} ${ALTURA}`} className="w-full" role="img" aria-label="Gráfico de linha: valores históricos e projetados por período">
          {gridY.map((gy, i) => (
            <line key={i} x1={MARGEM.esquerda} x2={LARGURA - MARGEM.direita} y1={y(gy)} y2={y(gy)} stroke="var(--border)" strokeWidth="1" />
          ))}

          <polyline points={linhaHist} fill="none" stroke="var(--chart-1)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          <polyline points={linhaProj} fill="none" stroke="var(--chart-3)" strokeWidth="2" strokeDasharray="4 3" strokeLinejoin="round" strokeLinecap="round" />

          {pontosComTipo.map((p, i) => (
            <g key={i}>
              <circle cx={p.cx} cy={p.cy} r="8" fill="transparent" onMouseEnter={() => setHover({ index: i, x: p.cx, y: p.cy })} onMouseLeave={() => setHover(null)} className="cursor-pointer" />
              <circle cx={p.cx} cy={p.cy} r="3" fill={p.tipo === "Histórico" ? "var(--chart-1)" : "var(--chart-3)"} />
            </g>
          ))}

          {pontosComTipo.map((p, i) => (
            <text
              key={i}
              x={p.cx}
              y={ALTURA - 8}
              textAnchor={i === 0 ? "start" : i === pontosComTipo.length - 1 ? "end" : "middle"}
              className="fill-muted-foreground"
              style={{ fontSize: 10, fontFamily: "var(--font-mono)" }}
            >
              {p.periodo}
            </text>
          ))}
        </svg>

        {hover && (
          <div
            className="pointer-events-none absolute z-10 rounded-md border bg-popover px-2 py-1 text-xs shadow-md"
            style={{ left: `${(hover.x / LARGURA) * 100}%`, top: `${(hover.y / ALTURA) * 100}%`, transform: "translate(-50%, -130%)" }}
          >
            <p className="font-medium text-foreground">{pontosComTipo[hover.index].periodo}</p>
            <p className="font-mono text-muted-foreground">{fmt(pontosComTipo[hover.index].valor)} · {pontosComTipo[hover.index].tipo}</p>
          </div>
        )}
      </div>
    </div>
  );
}
