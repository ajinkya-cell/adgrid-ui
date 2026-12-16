"use client";

import { forwardRef, useId, type PointerEvent } from "react";
import { cn } from "../lib/utils";
import { ChartCard, ChartTray, PopoutGradient, type ChartCardProps } from "./ChartCard";
import { useActiveIndex, useTween, useWidth } from "./hooks";
import { DIM_IN, DIM_OUT } from "./motion";
import { compact } from "./scale";
import { BREATHE_CSS, TrayState, cssFill, glassShadow, useSvgFills } from "./style";
import { useChartPalette } from "./theme";

// Stages narrowing by value. Horizontal: one machined band that steps down stage to stage, with
// soft curves between them, and the numbers above. Vertical: centred bars stacked top to bottom.
// The first stage is the popout; later stages step down in shade (or take the card's pattern).
// Each stage shows its count, its share of the first stage, and what it lost from the one before.

export interface FunnelDatum {
  label: string;
  value: number;
}

export interface FunnelProps extends Omit<ChartCardProps, "legend" | "table" | "children"> {
  /** Stages, widest first. */
  data: FunnelDatum[];
  orientation?: "horizontal" | "vertical";
  /** Curved joins between stages (horizontal). Default true. */
  curve?: boolean;
  /** Conversion from the first stage and drop-off from the one before. Default true. */
  showConversion?: boolean;
  /** Plot height in px (horizontal). Default 232. */
  height?: number;
  formatValue?: (value: number) => string;
  animateOnMount?: boolean;
}

const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(a / b < 0.1 ? 1 : 0)}%` : "—");
const TEXT_H = 78;

export const Funnel = forwardRef<HTMLDivElement, FunnelProps>(function Funnel(
  {
    data,
    orientation = "horizontal",
    curve = true,
    showConversion = true,
    height = 232,
    formatValue = compact,
    animateOnMount = true,
    ...card
  },
  ref
) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const pal = useChartPalette(card.palette);
  const look = { pattern: card.pattern ?? "none", fillStyle: card.fillStyle ?? "flat" } as const;
  const fills = useSvgFills(uid, look);
  const [plotRef, width] = useWidth<HTMLDivElement>();
  const n = data.length;
  const loading = !!card.loading;
  const { active, setActive, focusProps } = useActiveIndex(n);
  const first = data[0]?.value || 1;
  // Numbers and shapes count up from zero on mount; while loading they sit at an even staircase.
  const raw = loading ? data.map((_, i) => first * (1 - (i / Math.max(1, n)) * 0.6)) : data.map((d) => Math.max(0, d.value));
  const shown = useTween(raw, animateOnMount);
  const frac = (i: number) => Math.min(1, (shown[i] ?? 0) / first);
  const labelId = `${uid}-label`;
  const dim = (i: number) => active != null && active !== i;
  const shade = (i: number) => pal.slice(Math.min(i, 5));

  const stats = (i: number) => ({
    conv: pct(data[i].value, first),
    drop: i > 0 ? pct(data[i - 1].value - data[i].value, data[i - 1].value) : null,
  });

  const shared = {
    ...card,
    ref,
    labelId,
    table: {
      columns: ["stage", "value", "of first", "drop-off"],
      rows: data.map((d, i) => [d.label, formatValue(d.value), stats(i).conv, stats(i).drop ?? ""]),
    },
  };

  if (orientation === "vertical") {
    return (
      <ChartCard {...shared}>
        <ChartTray
          className={cn("px-4 py-3.5", n === 0 && "min-h-[160px]", loading && "v-breathe")}
          role="list"
          aria-labelledby={card.label ? labelId : undefined}
          {...focusProps}
          onPointerLeave={() => setActive(null)}
        >
          {(n === 0 || loading) && <style>{BREATHE_CSS}</style>}
          {n === 0 && <TrayState loading={loading} text={card.emptyText} />}
          <div className="flex flex-col gap-2.5">
            {data.map((d, i) => {
              const s = stats(i);
              return (
                <div
                  key={i}
                  role="listitem"
                  onPointerEnter={() => setActive(i)}
                  className={cn("grid grid-cols-[5.5rem_1fr_4.5rem] items-center gap-3 text-xs", dim(i) && "opacity-45")}
                  style={{ transition: active != null ? DIM_IN : DIM_OUT }}
                >
                  <span className={cn("truncate", active === i ? "text-neutral-100" : "text-neutral-400")}>{d.label}</span>
                  <span className="relative flex h-6 items-center justify-center">
                    <span
                      className="h-full rounded-md"
                      style={{
                        width: `${Math.max(2, frac(i) * 100)}%`,
                        background: i === 0 ? pal.pop.css : cssFill(shade(i), look, { horizontal: true }),
                        boxShadow: i === 0 ? "inset 0 1px 0 rgba(255,255,255,0.35)" : glassShadow(look),
                      }}
                    />
                  </span>
                  <span className="text-right">
                    <span className="block font-medium tabular-nums text-neutral-100">{formatValue(Math.round(shown[i] ?? 0))}</span>
                    {showConversion && i > 0 && <span className="block text-[10.5px] tabular-nums text-neutral-500">{s.conv}</span>}
                  </span>
                </div>
              );
            })}
          </div>
        </ChartTray>
      </ChartCard>
    );
  }

  // Horizontal: the band lives under a strip of numbers.
  const sw = n ? width / n : 0;
  const bandTop = TEXT_H;
  const bandH = height - TEXT_H - 14;
  const mid = bandTop + bandH / 2;
  // Never thinner than 6px, so a tiny last stage still reads.
  const half = (i: number) => Math.max(3, (frac(i) * bandH) / 2);
  const GAP = 2;
  const segment = (i: number) => {
    const x0 = i * sw + (i ? GAP / 2 : 0);
    const x1 = (i + 1) * sw - (i < n - 1 ? GAP / 2 : 0);
    const h0 = half(i);
    const h1 = i < n - 1 ? half(i + 1) : h0;
    // Flat for the first 55% of the stage, then ease into the next stage's height.
    const xm = x0 + (x1 - x0) * 0.55;
    const top = curve
      ? `M${x0} ${mid - h0}L${xm} ${mid - h0}C${(xm + x1) / 2} ${mid - h0} ${(xm + x1) / 2} ${mid - h1} ${x1} ${mid - h1}`
      : `M${x0} ${mid - h0}L${xm} ${mid - h0}L${x1} ${mid - h1}`;
    const bottom = curve
      ? `L${x1} ${mid + h1}C${(xm + x1) / 2} ${mid + h1} ${(xm + x1) / 2} ${mid + h0} ${xm} ${mid + h0}L${x0} ${mid + h0}Z`
      : `L${x1} ${mid + h1}L${xm} ${mid + h0}L${x0} ${mid + h0}Z`;
    return top + bottom;
  };
  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setActive(Math.min(Math.max(Math.floor(((e.clientX - rect.left) / rect.width) * n), 0), n - 1));
  };

  return (
    <ChartCard {...shared}>
      <ChartTray
        ref={plotRef}
        style={{ height }}
        className="overflow-hidden"
        role="img"
        aria-labelledby={card.label ? labelId : undefined}
        {...focusProps}
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onPointerLeave={() => setActive(null)}
      >
        {n === 0 && <TrayState loading={loading} text={card.emptyText} />}
        {width > 0 && n > 0 && (
          <>
            <svg width={width} height={height} className="absolute inset-0 block" aria-hidden>
              {loading && <style>{BREATHE_CSS}</style>}
              <defs>
                <PopoutGradient id={`${uid}-pop`} />
              </defs>
              {data.map((_, i) => (
                <line key={`d${i}`} x1={Math.round(i * sw) + 0.5} x2={Math.round(i * sw) + 0.5} y1={12} y2={height - 12} stroke="rgba(255,255,255,0.04)" />
              ))}
              {data.map((_, i) => (
                <path
                  key={i}
                  d={segment(i)}
                  className={loading ? "v-breathe" : undefined}
                  fill={i === 0 ? `url(#${uid}-pop)` : fills.fill(shade(i))}
                  {...(i === 0 ? null : fills.bevel)}
                  style={{ opacity: dim(i) ? 0.4 : 1, transition: active != null ? DIM_IN : DIM_OUT }}
                />
              ))}
              {fills.defs()}
            </svg>
            <div className="pointer-events-none absolute inset-x-0 top-0 flex" style={{ height: TEXT_H }}>
              {data.map((d, i) => {
                const s = stats(i);
                return (
                  <div
                    key={i}
                    className={cn("min-w-0 flex-1 px-3 pt-3", dim(i) && "opacity-45")}
                    style={{ transition: active != null ? DIM_IN : DIM_OUT }}
                  >
                    <div className={cn("truncate text-[11px]", active === i ? "text-neutral-200" : "text-neutral-500")}>{d.label}</div>
                    <div className="mt-0.5 text-[17px] font-medium leading-tight tracking-[-0.01em] tabular-nums text-neutral-100">
                      {loading ? "—" : formatValue(Math.round(shown[i] ?? 0))}
                    </div>
                    {showConversion && !loading && (
                      <div className="mt-0.5 flex gap-2 text-[10.5px] tabular-nums">
                        <span className="text-neutral-400">{s.conv}</span>
                        {s.drop && <span className="text-neutral-600">−{s.drop}</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </ChartTray>
    </ChartCard>
  );
});

export default Funnel;
