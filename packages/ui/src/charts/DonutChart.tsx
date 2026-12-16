"use client";

import { forwardRef, useId, useState, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { ChartCard, ChartTray, PopoutGradient, Swatch, type ChartCardProps } from "./ChartCard";
import { useTween, useWidth } from "./hooks";
import { DIM_IN, DIM_OUT } from "./motion";
import { compact, ringSegment } from "./scale";
import { useChartPalette } from "./theme";
import { BREATHE_CSS, TrayState, useSvgFills } from "./style";

// Parts of a whole, as a ring of machined segments in a recessed socket. The first slice is
// popout and the rest step down in luminance, split by 2px cuts. The total sits in a sunken face
// in the middle; hovering or focusing a slice (in the ring or the list) lifts it out by 3px and
// puts its numbers in the face. On mount the ring sweeps round from twelve o'clock.

export interface DonutDatum {
  label: string;
  value: number;
}

export interface DonutChartProps extends Omit<ChartCardProps, "legend" | "table" | "children"> {
  /** Slices, in the order they should run. Put the largest first so it gets the popout. */
  data: DonutDatum[];
  variant?: "donut" | "pie";
  /** Ring diameter in px. Default 168. */
  diameter?: number;
  /** Ring thickness in px. Default 20. */
  thickness?: number;
  /** Shown in the face when nothing is active. Default: the formatted total. */
  centerValue?: ReactNode;
  /** Under the centre value. Default "Total". */
  centerLabel?: ReactNode;
  /** The list of slices beside the ring. Default true. */
  legend?: boolean;
  formatValue?: (value: number) => string;
  animateOnMount?: boolean;
  /** Gap between slices in degrees. Default: a 2px cut. */
  padAngle?: number;
  /** Run slices largest first; when the data changes they slide to their new places. */
  sortSlices?: boolean;
}

const pct = (v: number, total: number) => `${total ? Math.round((v / total) * 1000) / 10 : 0}%`;

export const DonutChart = forwardRef<HTMLDivElement, DonutChartProps>(function DonutChart(
  {
    data,
    variant = "donut",
    diameter = 168,
    thickness = 20,
    centerValue,
    centerLabel = "Total",
    legend = true,
    formatValue = compact,
    animateOnMount = true,
    padAngle,
    sortSlices = false,
    ...card
  },
  ref
) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const pal = useChartPalette(card.palette);
  const loading = !!card.loading;
  const look = { pattern: card.pattern ?? "none", fillStyle: card.fillStyle ?? "flat" } as const;
  const fills = useSvgFills(uid, look);
  const sliceFill = (i: number, popId: string) => (i === 0 ? `url(#${popId})` : fills.fill(pal.slice(i)));
  // The legend swatch is CSS, so it gets the plain colour and draws its own pattern.
  const swatchFill = (i: number, popId: string) => (i === 0 ? `url(#${popId})` : pal.slice(i));
  const labelId = `${uid}-label`;
  const [trayRef, width] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  // While loading the ring is split evenly and breathes; then the slices ease to their real shares.
  const raw = data.map((d) => (loading ? 1 : Math.max(0, d.value)));
  // Each slice's start and share of the ring tween together, so a re-sort slides slices round.
  const rawTotal = raw.reduce((a, b) => a + b, 0) || 1;
  const order = data.map((_, i) => i);
  if (sortSlices) order.sort((a, b) => raw[b] - raw[a]);
  const startFrac = data.map(() => 0);
  order.reduce((acc, i) => ((startFrac[i] = acc), acc + raw[i] / rawTotal), 0);
  const geo = useTween([...startFrac, ...raw.map((v) => v / rawTotal)], false, 0.7, undefined, sortSlices ? "spring" : "out");
  const values = raw;
  const [sweep] = useTween([1], animateOnMount, 1);
  // The hovered slice eases outward instead of jumping (and back, a touch slower).
  const lifts = useTween(data.map((_, i) => (active === i ? 3 : 0)), false, active != null ? 0.2 : 0.3);
  const total = values.reduce((a, b) => a + b, 0);
  const N = data.length;
  const targetTotal = raw.reduce((a, b) => a + b, 0);
  const side = width === 0 || width >= 340;

  const D = diameter;
  const c = D / 2;
  const r1 = c - 4;
  const r0 = variant === "pie" ? 0 : Math.max(8, r1 - thickness);
  const gapDeg = padAngle ?? ((2 / Math.max(12, (r0 + r1) / 2)) * 180) / Math.PI;

  const slices = data.map((_, i) => ({
    i,
    start: (geo[i] ?? 0) * 360 * sweep,
    span: total ? Math.max(0, geo[N + i] ?? 0) * 360 * sweep : 0,
  }));

  if (data.length === 0) {
    return (
      <ChartCard {...card} ref={ref} labelId={labelId}>
        <ChartTray className="min-h-[160px] flex-1">
          <TrayState loading={loading} text={card.emptyText} />
        </ChartTray>
      </ChartCard>
    );
  }

  const face = loading
    ? { value: "—", label: centerLabel }
    : active == null
    ? { value: centerValue ?? formatValue(targetTotal), label: centerLabel }
    : { value: pct(raw[active], targetTotal), label: data[active]?.label };

  return (
    <ChartCard
      {...card}
      ref={ref}
      labelId={labelId}
      table={{ columns: ["Slice", "Value", "Share"], rows: data.map((d) => [d.label, formatValue(d.value), pct(d.value, targetTotal)]) }}
    >
      <ChartTray ref={trayRef} className={cn("flex flex-1 items-center justify-center gap-5 p-4", side ? "flex-row" : "flex-col gap-3")}>
        <div className="relative shrink-0" style={{ width: D, height: D }}>
          <svg
            width={D}
            height={D}
            className="block overflow-visible"
            role="img"
            aria-labelledby={card.label ? labelId : undefined}
            onPointerLeave={() => setActive(null)}
          >
            <defs>
              <PopoutGradient id={`${uid}-pop`} />
            </defs>
            {/* The socket the ring sits in. */}
            <path d={ringSegment(c, c, r0, r1, 0, 360)} fill="#070707" />
            {slices.map(({ i, start, span }) => {
              if (span <= gapDeg) return null;
              const lift = lifts[i] ?? 0;
              return (
                <path
                  key={i}
                  d={ringSegment(c, c, r0 && r0 + lift * 0.3, r1 + lift, start + gapDeg / 2, start + span - gapDeg / 2)}
                  fill={sliceFill(i, `${uid}-pop`)}
                  {...(i === 0 ? null : fills.bevel)}
                  className={loading ? "v-breathe" : undefined}
                  style={{
                    opacity: active != null && active !== i ? 0.45 : 1,
                    // In colour palettes the lifted slice glows softly in its own colour.
                    filter: !pal.mono && active === i ? `drop-shadow(0 0 7px ${i === 0 ? pal.pop.top : pal.slice(i)})` : undefined,
                    transition: active != null ? `${DIM_IN}, filter 150ms ease-out` : `${DIM_OUT}, filter 300ms ease-out`,
                  }}
                  onPointerEnter={() => setActive(i)}
                />
              );
            })}
            {r0 > 0 && (
              <circle cx={c} cy={c} r={Math.max(0, r0 - 7)} fill="#070707" stroke="rgba(255,255,255,0.04)" />
            )}
            {loading && <style>{BREATHE_CSS}</style>}
            {fills.defs()}
          </svg>
          {r0 > 0 && (
            <div aria-hidden className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              {/* transitions.dev "text swap soft": the centre re-enters with a short fade and blur. */}
              <style>{SWAP_CSS}</style>
              <span key={`v-${face.value}`} className="v-swap text-[22px] font-semibold leading-none tracking-[-0.04em] text-neutral-100 tabular-nums">
                {face.value}
              </span>
              <span key={`l-${String(face.label)}`} className="v-swap mt-1.5 max-w-[60%] truncate text-[11px] text-neutral-500">
                {face.label}
              </span>
            </div>
          )}
        </div>

        {legend && (
          <ul className={cn("flex min-w-0 flex-col gap-0.5", side ? "flex-1" : "w-full")}>
            {(sortSlices ? order : data.map((_, i) => i)).map((i) => {
              const d = data[i];
              return (
              <li key={i}>
                <button
                  type="button"
                  onPointerEnter={() => setActive(i)}
                  onPointerLeave={() => setActive(null)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className={cn(
                    "flex h-7 w-full items-center gap-2.5 rounded-lg px-2 text-left text-xs outline-none transition-colors duration-150",
                    "focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-white/40",
                    active === i ? "bg-white/[0.03] text-neutral-100" : "text-neutral-400"
                  )}
                >
                  <Swatch tone={i} mark="bar" fill={swatchFill(i, `${uid}-pop`)} />
                  <span className="min-w-0 flex-1 truncate">{d.label}</span>
                  <span className="font-medium tabular-nums text-neutral-100">{formatValue(d.value)}</span>
                  <span className="w-10 text-right tabular-nums text-neutral-500">{pct(d.value, targetTotal)}</span>
                </button>
              </li>
              );
            })}
          </ul>
        )}
      </ChartTray>
    </ChartCard>
  );
});

export default DonutChart;

const SWAP_CSS = `
.v-swap{animation:v-swap-in 220ms cubic-bezier(0.22,1,0.36,1) both}
@keyframes v-swap-in{from{opacity:0;filter:blur(2px);transform:translateY(2px)}}
@media (prefers-reduced-motion:reduce){.v-swap{animation:none}}
`;
