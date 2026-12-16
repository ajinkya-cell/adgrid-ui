"use client";

import { forwardRef, useId, useState, type PointerEvent, type ReactNode } from "react";
import { ChartCard, ChartTray, type ChartCardProps } from "./ChartCard";
import { useTween, useWidth } from "./hooks";
import { arcPath, clamp, polar } from "./scale";
import { useChartPalette } from "./theme";
import { BREATHE_CSS, TrayState, useSvgFills } from "./style";

// Progress toward several goals as concentric rings. Each ring is a recessed track cut into the
// tray; the progress is a popout arc in it, outermost first and stepping down in luminance
// inward. The rings run 270° clockwise from twelve o'clock and their names sit in the open
// quarter. Hovering a ring dims the others and puts its number in the middle.

export interface RadialBarDatum {
  label: string;
  value: number;
  /** Default 100. */
  max?: number;
}

export interface RadialBarChartProps extends Omit<ChartCardProps, "legend" | "table" | "children"> {
  data: RadialBarDatum[];
  /** Diameter in px. Default 208. */
  diameter?: number;
  /** Ring thickness in px. Default 10. */
  thickness?: number;
  /** Space between rings in px. Default 6. */
  gap?: number;
  /** Shown in the middle when nothing is active. */
  centerValue?: ReactNode;
  centerLabel?: ReactNode;
  /** Formats a ring's value. Default: percent of its max. */
  formatValue?: (value: number, max: number) => string;
  animateOnMount?: boolean;
  /** A pearl seated on the end of each arc, marking where the progress stops. */
  tip?: boolean;
  /** Hatch the empty part of each track, so "remaining" reads as its own thing. */
  trackPattern?: boolean;
}

const SWEEP = 270;
const defaultFormat = (v: number, max: number) => `${Math.round((v / (max || 1)) * 100)}%`;

export const RadialBarChart = forwardRef<HTMLDivElement, RadialBarChartProps>(function RadialBarChart(
  {
    data,
    diameter = 208,
    thickness = 10,
    gap = 6,
    centerValue,
    centerLabel,
    formatValue = defaultFormat,
    animateOnMount = true,
    tip = false,
    trackPattern = false,
    ...card
  },
  ref
) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const pal = useChartPalette(card.palette);
  const labelId = `${uid}-label`;
  const [trayRef, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const loading = !!card.loading;
  const fills = useSvgFills(uid, { pattern: card.pattern ?? "none", fillStyle: card.fillStyle ?? "flat" });
  const trackFills = useSvgFills(`${uid}t`, { pattern: "hatch", fillStyle: "flat" });
  // While loading every ring sits at a third and breathes, then eases to its real progress.
  const fracs = data.map((d) => (loading ? 0.33 : clamp(d.value / (d.max ?? 100), 0, 1)));
  const shown = useTween(fracs, animateOnMount, 1);

  const D = Math.max(120, Math.min(diameter, width ? width - 24 : diameter));
  const c = D / 2;
  const rOuter = c - thickness / 2 - 2;
  const radius = (k: number) => rOuter - k * (thickness + gap);
  const rings = data.filter((_, k) => radius(k) - thickness / 2 > 8);

  const onPointer = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const d = Math.hypot(e.clientX - rect.left - c, e.clientY - rect.top - c);
    const k = Math.round((rOuter - d) / (thickness + gap));
    setActive(k >= 0 && k < rings.length && Math.abs(radius(k) - d) <= thickness / 2 + gap / 2 ? k : null);
  };

  if (data.length === 0) {
    return (
      <ChartCard {...card} ref={ref} labelId={labelId}>
        <ChartTray className="min-h-[180px]">
          <TrayState loading={loading} text={card.emptyText} />
        </ChartTray>
      </ChartCard>
    );
  }

  const face = loading
    ? { value: "—", label: centerLabel }
    : active == null
      ? { value: centerValue, label: centerLabel }
      : { value: formatValue(data[active].value, data[active].max ?? 100), label: data[active].label };

  return (
    <ChartCard
      {...card}
      ref={ref}
      labelId={labelId}
      table={{
        columns: ["Goal", "Value", "Target"],
        rows: data.map((d) => [d.label, formatValue(d.value, d.max ?? 100), String(d.max ?? 100)]),
      }}
    >
      <ChartTray ref={trayRef} className="flex justify-center p-4">
        <div className="relative" style={{ width: D, height: D }}>
          <svg
            width={D}
            height={D}
            className="block overflow-visible"
            role="img"
            aria-labelledby={card.label ? labelId : undefined}
            onPointerMove={onPointer}
            onPointerLeave={() => setActive(null)}
          >
            <defs>
              <linearGradient id={`${uid}-pop`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={D}>
                <stop offset="0%" stopColor={pal.pop.top} />
                <stop offset="100%" stopColor={pal.pop.bottom} />
              </linearGradient>
            </defs>
            {rings.map((d, k) => {
              const r = radius(k);
              const f = shown[k];
              const dim = active != null && active !== k;
              return (
                <g key={k} className={`transition-opacity duration-150${loading ? " v-breathe" : ""}`} style={{ opacity: dim ? 0.4 : 1 }}>
                  <path d={arcPath(c, c, r, 0, SWEEP)} fill="none" stroke="#070707" strokeWidth={thickness} strokeLinecap="round" />
                  {trackPattern && (
                    <path
                      d={arcPath(c, c, r, 0, SWEEP)}
                      fill="none"
                      stroke={trackFills.fill("rgba(255,255,255,0.16)")}
                      strokeWidth={thickness - 4}
                      strokeLinecap="round"
                    />
                  )}
                  {f > 0.002 && (
                    <path
                      d={arcPath(c, c, r, 0, Math.max(0.5, SWEEP * f))}
                      fill="none"
                      stroke={k === 0 ? `url(#${uid}-pop)` : fills.fill(pal.slice(k))}
                      strokeWidth={thickness - 2}
                      strokeLinecap="round"
                    />
                  )}
                  {tip && f > 0.002 && !loading && (() => {
                    const [tx, ty] = polar(c, c, r, Math.max(0.5, SWEEP * f));
                    return (
                      <g aria-hidden>
                        <circle cx={tx} cy={ty} r={(thickness - 2) / 2 + 1.5} fill="#0c0c0d" />
                        <circle cx={tx} cy={ty} r={Math.max(1.5, (thickness - 2) / 2 - 0.5)} fill={pal.pearl} />
                      </g>
                    );
                  })()}
                  <text
                    x={c - 10}
                    y={c - r}
                    textAnchor="end"
                    dominantBaseline="middle"
                    style={{ fontSize: 10.5, fontFeatureSettings: "'tnum'" }}
                  >
                    <tspan fill={active === k ? "rgb(245 245 245)" : "rgb(163 163 163)"}>{d.label}</tspan>
                    <tspan fill="rgb(115 115 115)" dx="5">
                      {formatValue(d.value, d.max ?? 100)}
                    </tspan>
                  </text>
                </g>
              );
            })}
            {loading && <style>{BREATHE_CSS}</style>}
            {fills.defs()}
            {trackFills.defs()}
          </svg>
          {(face.value != null || face.label != null) && (
            <div aria-hidden className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              {face.value != null && (
                <span className="text-[20px] font-semibold leading-none tracking-[-0.04em] text-neutral-100 tabular-nums">{face.value}</span>
              )}
              {face.label != null && <span className="mt-1.5 max-w-[40%] truncate text-[11px] text-neutral-500">{face.label}</span>}
            </div>
          )}
        </div>
      </ChartTray>
    </ChartCard>
  );
});

export default RadialBarChart;
