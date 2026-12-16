"use client";

import { forwardRef, useId, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { cn } from "../lib/utils";
import { ChartCard, ChartTray, PopoutGradient, Swatch, type ChartCardProps } from "./ChartCard";
import { ChartTooltip, SubtleNumber } from "./ChartTooltip";
import { XLabels, YGrid, labelWidth } from "./axes";
import { useActiveIndex, useTween, useWidth } from "./hooks";
import { DIM_IN, DIM_OUT } from "./motion";
import type { ChartSeries, Datum } from "./LineChart";
import { barPath, compact, linear, niceDomain, num } from "./scale";
import { useChartPalette } from "./theme";
import { BREATHE_CSS, TrayState, cssFill, glassShadow, useSeriesState, useSvgFills, type SeriesStateProps } from "./style";

// Bars as machined parts. Each bar sits in a slot cut into the tray, and the value rises out of it
// as a popout part with a rounded data end; zero stays a firm cut line, and negatives hang below
// it. Grouped bars stand side by side; stacked segments are split by 2px cuts. Horizontal bars
// become a ranked list: label and value on one line, a recessed track with its fill underneath.
// Hovering a category dims the rest.

export interface BarChartProps extends Omit<ChartCardProps, "legend" | "table" | "children">, SeriesStateProps {
  data: Datum[];
  series: ChartSeries[];
  xKey: string;
  orientation?: "vertical" | "horizontal";
  stacked?: boolean;
  /** Show the recessed slot behind each bar. Default true. */
  slots?: boolean;
  /** Plot height in px for vertical bars. Default 180. */
  height?: number;
  grid?: boolean;
  legend?: boolean;
  tooltip?: boolean;
  formatValue?: (value: number) => string;
  formatX?: (x: string | number) => string;
  animateOnMount?: boolean;
  /** While a category is active, the card's headline shows its value (the stack total when stacked). */
  followValue?: boolean;
  /** Order categories by value (the stack total, or the first visible series). Bars re-sort on a spring. */
  sort?: "none" | "asc" | "desc";
  /** A category (a value of `xKey`) that stays bright while the others dim, e.g. "this month". */
  highlight?: string | number;
  /** Values at the bar ends: stack totals, or each bar where there's room. */
  valueLabels?: boolean;
  /** Rounding of the bar's data end, in px. Default 4. */
  radius?: number;
}

const PAD = { r: 10, t: 14, b: 28 };
const GAP = 2;
const RADIUS = 4;
const LABEL_FONT = { fontSize: 10, fontFeatureSettings: "'tnum'" } as const;

export const BarChart = forwardRef<HTMLDivElement, BarChartProps>(function BarChart(
  {
    data,
    series,
    xKey,
    orientation = "vertical",
    stacked = false,
    slots = true,
    height = 180,
    grid = true,
    legend = true,
    tooltip = true,
    formatValue = compact,
    formatX = String,
    animateOnMount = true,
    followValue = false,
    sort = "none",
    highlight,
    valueLabels = false,
    radius: radiusProp = RADIUS,
    interactiveLegend,
    hiddenSeries,
    pinnedSeries,
    onSeriesToggle,
    onSeriesPin,
    ...card
  },
  ref
) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const pal = useChartPalette(card.palette);
  const labelId = `${uid}-label`;
  const [plotRef, width] = useWidth<HTMLDivElement>();
  const n = data.length;
  const m = series.length;
  const loading = !!card.loading;
  const look = { pattern: card.pattern ?? "none", fillStyle: card.fillStyle ?? "flat" } as const;
  const fills = useSvgFills(uid, look);
  const ss = useSeriesState(series.map((s) => s.key), { interactiveLegend, hiddenSeries, pinnedSeries, onSeriesToggle, onSeriesPin });
  // Hidden series drop to zero, so their bars sink away and the axis rescales.
  const actual = series.flatMap((s) => data.map((d) => (ss.isHidden(s.key) ? 0 : num(d[s.key]))));
  const realTop = Math.max(1, ...actual.map(Math.abs));
  // While loading, every bar stands low and breathes; when data lands they grow into place.
  const raw = loading ? actual.map(() => realTop * 0.2) : actual;
  const shown = useTween(raw, animateOnMount);
  const { active, setActive, focusProps } = useActiveIndex(n);
  const toneOf = (si: number) => series[si].tone ?? si;
  const val = (si: number, i: number) => shown[si * n + i];
  const target = (si: number, i: number) => raw[si * n + i];

  const sums = data.map((_, i) => series.reduce((acc, __, si) => acc + Math.max(0, target(si, i)), 0));
  const negs = data.map((_, i) => series.reduce((acc, __, si) => acc + Math.min(0, target(si, i)), 0));
  const hi = stacked ? Math.max(0, ...sums) : Math.max(0, ...raw);
  const lo = stacked ? Math.min(0, ...negs) : Math.min(0, ...raw);

  const visible = series.map((s, si) => ({ s, si })).filter(({ s }) => !ss.isHidden(s.key));
  const lead = visible[0]?.si ?? 0;
  const followed = followValue && active != null && !loading && n > 0;
  const followedValue = followed ? formatValue(stacked ? sums[active!] : num(data[active!][series[lead].key])) : "";
  const seriesOpacity = (si: number) => (loading ? undefined : ss.opacity(series[si].key));

  // Sorting: each category gets a slot; slots tween on a spring, so bars slide to their new place.
  const sortKey = (i: number) => (stacked ? sums[i] : target(lead, i));
  const order = data.map((_, i) => i);
  if (sort !== "none") order.sort((a, b) => (sort === "asc" ? sortKey(a) - sortKey(b) : sortKey(b) - sortKey(a)));
  const slotOf = data.map(() => 0);
  order.forEach((di, slot) => (slotOf[di] = slot));
  const slot = useTween(slotOf, false, 0.6, undefined, "spring");
  const slotAt = (i: number) => slot[i] ?? i;
  // Horizontal rows move by whole rows, so measure one.
  const listRef = useRef<HTMLDivElement>(null);
  const [rowStep, setRowStep] = useState(0);
  useLayoutEffect(() => {
    const kids = listRef.current?.children;
    const step = kids && kids.length > 1 ? (kids[1] as HTMLElement).offsetTop - (kids[0] as HTMLElement).offsetTop : 0;
    if (step && step !== rowStep) setRowStep(step);
  });
  const hlIdx = highlight != null ? data.findIndex((d) => d[xKey] === highlight) : -1;
  const dimmed = (i: number) => (active != null ? active !== i : hlIdx >= 0 && hlIdx !== i);
  const barFill = (si: number, horizontal = false) =>
    toneOf(si) === 0 ? (horizontal ? pal.pop.css : `url(#${uid}-pop)`) : horizontal ? cssFill(pal.tone(toneOf(si)).fill, look, { horizontal: true }) : fills.fill(pal.tone(toneOf(si)).fill);

  const shared = {
    ...card,
    ref,
    labelId,
    value: followed ? <SubtleNumber value={followedValue} /> : card.value,
    valueCaption: followed ? formatX(data[active!][xKey] ?? "") : card.valueCaption,
    legend:
      legend && m > 1
        ? series.map((s, si) => ({
            label: s.label,
            tone: toneOf(si),
            mark: "bar" as const,
            ...(ss.interactive
              ? { hidden: ss.isHidden(s.key), pinned: ss.pinned === s.key, onToggle: () => ss.toggle(s.key), onPin: () => ss.pin(s.key) }
              : null),
          }))
        : undefined,
    table: {
      columns: [xKey, ...series.map((s) => (ss.isHidden(s.key) ? `${s.label} (hidden)` : s.label))],
      rows: data.map((d) => [formatX(d[xKey] ?? ""), ...series.map((s) => formatValue(num(d[s.key])))]),
    },
  };

  if (orientation === "horizontal") {
    const top = hi || 1;
    return (
      <ChartCard {...shared}>
        <ChartTray
          className={cn("px-4 py-3.5", n === 0 && "min-h-[120px]", loading && "v-breathe")}
          role="list"
          aria-labelledby={card.label ? labelId : undefined}
          {...focusProps}
          onPointerLeave={() => setActive(null)}
        >
          {(n === 0 || loading) && <style>{BREATHE_CSS}</style>}
          {n === 0 && <TrayState loading={loading} text={card.emptyText} />}
          <div ref={listRef} className="flex flex-col gap-3">
            {data.map((d, i) => (
              <div
                key={i}
                role="listitem"
                onPointerEnter={() => setActive(i)}
                className={cn(dimmed(i) && "opacity-45")}
                style={{
                  transition: active != null ? DIM_IN : DIM_OUT,
                  transform: sort !== "none" && rowStep ? `translateY(${(slotAt(i) - i) * rowStep}px)` : undefined,
                }}
              >
                <div className="flex items-baseline justify-between gap-3 text-xs">
                  <span className={cn("truncate transition-colors duration-150", active === i ? "text-neutral-100" : "text-neutral-400")}>
                    {formatX(d[xKey] ?? "")}
                  </span>
                  <span className="flex shrink-0 items-center gap-2.5 font-medium tabular-nums text-neutral-100">
                    {stacked ? (
                      formatValue(sums[i])
                    ) : (
                      series.map((s, si) => (
                        <span key={s.key} className="flex items-center gap-1.5">
                          {m > 1 && <Swatch tone={toneOf(si)} mark="bar" />}
                          <span className={si > 0 ? "text-neutral-400" : undefined}>{formatValue(target(si, i))}</span>
                        </span>
                      ))
                    )}
                  </span>
                </div>
                {(stacked ? [0] : series.map((_, si) => si)).map((si) => (
                  <div
                    key={si}
                    className="relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#070707] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9),0_1px_0_rgba(255,255,255,0.05)]"
                  >
                    {stacked ? (
                      (() => {
                        let acc = 0;
                        const last = series.reduce((l, _, k) => (val(k, i) > 0 ? k : l), -1);
                        return series.map((s, k) => {
                          const v = Math.max(0, val(k, i));
                          const left = (acc / top) * 100;
                          acc += v;
                          const cut = k > 0 ? GAP : 0;
                          return (
                            <span
                              key={s.key}
                              className={cn("absolute inset-y-0", k === last && "rounded-r-full")}
                              style={{
                                left: `calc(${left}% + ${cut}px)`,
                                width: `max(0px, calc(${(v / top) * 100}% - ${cut}px))`,
                                background: barFill(k, true),
                                boxShadow: toneOf(k) === 0 ? undefined : glassShadow(look),
                                opacity: seriesOpacity(k),
                                transition: "opacity 250ms cubic-bezier(0.22, 1, 0.36, 1)",
                              }}
                            />
                          );
                        });
                      })()
                    ) : (
                      <span
                        className="absolute inset-y-0 left-0 rounded-full"
                        style={{
                          width: `${(Math.max(0, val(si, i)) / top) * 100}%`,
                          background: barFill(si, true),
                          boxShadow: toneOf(si) === 0 ? undefined : glassShadow(look),
                          opacity: seriesOpacity(si),
                          transition: "opacity 250ms cubic-bezier(0.22, 1, 0.36, 1)",
                        }}
                      />
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </ChartTray>
      </ChartCard>
    );
  }

  const { min, max, ticks } = niceDomain(lo, hi, height < 140 ? 3 : 4);
  const padL = labelWidth(ticks.map(formatValue));
  const iw = Math.max(1, width - padL - PAD.r);
  const bw = iw / Math.max(1, n);
  const yAt = linear(min, max, height - PAD.b, PAD.t);
  const y0 = yAt(0);
  const gap = 3;
  const barW = stacked
    ? Math.min(Math.max(bw * 0.5, 6), 28)
    : Math.min(Math.max((bw * 0.64 - (m - 1) * gap) / Math.max(1, m), 3), 16);
  const groupW = stacked ? barW : m * barW + (m - 1) * gap;
  const center = (i: number) => padL + bw * slotAt(i) + bw / 2;
  const barX = (i: number, si: number) => center(i) - groupW / 2 + (stacked ? 0 : si * (barW + gap));
  const fill = (si: number) => barFill(si);
  const paint = (si: number) => ({
    fill: fill(si),
    ...(toneOf(si) === 0 ? null : fills.bevel),
    style: { opacity: seriesOpacity(si), transition: "opacity 250ms cubic-bezier(0.22, 1, 0.36, 1)" },
  });
  const slotPath = (x: number) => barPath(x, PAD.t, barW, height - PAD.b - PAD.t, Math.min(radiusProp, barW / 2) + 1, "none");

  const onPointer = (e: PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const s = Math.min(Math.max(Math.floor(((e.clientX - rect.left) / rect.width) * n), 0), n - 1);
    setActive(order[s] ?? s);
  };

  const bars = (i: number) => {
    if (!stacked) {
      return series.map((s, si) => {
        const v = val(si, i);
        const y1 = yAt(v);
        const x = barX(i, si);
        return (
          <path
            key={s.key}
            d={v >= 0 ? barPath(x, y1, barW, y0 - y1, radiusProp, "top") : barPath(x, y0, barW, y1 - y0, radiusProp, "bottom")}
            {...paint(si)}
          />
        );
      });
    }
    let pos = 0;
    let neg = 0;
    const topPos = series.reduce((l, _, k) => (val(k, i) > 0 ? k : l), -1);
    const topNeg = series.reduce((l, _, k) => (val(k, i) < 0 ? k : l), -1);
    return series.map((s, si) => {
      const v = val(si, i);
      const x = barX(i, si);
      if (v >= 0) {
        const yb = yAt(pos) - (pos > 0 ? GAP : 0);
        pos += v;
        const yt = yAt(pos);
        return <path key={s.key} d={barPath(x, yt, barW, yb - yt, radiusProp, si === topPos ? "top" : "none")} {...paint(si)} />;
      }
      const yt = yAt(neg) + (neg < 0 ? GAP : 0);
      neg += v;
      const yb = yAt(neg);
      return <path key={s.key} d={barPath(x, yt, barW, yb - yt, radiusProp, si === topNeg ? "bottom" : "none")} {...paint(si)} />;
    });
  };

  // Value labels: the stack total above each stack, or each bar's value where the bar is wide enough.
  const labels = (i: number) => {
    if (!valueLabels || loading) return null;
    if (stacked) {
      const tot = series.reduce((a, _, si) => a + Math.max(0, val(si, i)), 0);
      return (
        <text x={center(i)} y={yAt(tot) - 5} textAnchor="middle" fill="rgb(140 140 140)" style={LABEL_FONT}>
          {formatValue(sums[i])}
        </text>
      );
    }
    if (barW < 16) return null;
    return visible.map(({ s, si }) => {
      const v = val(si, i);
      return (
        <text key={s.key} x={barX(i, si) + barW / 2} y={v >= 0 ? yAt(v) - 5 : yAt(v) + 12} textAnchor="middle" fill="rgb(140 140 140)" style={LABEL_FONT}>
          {formatValue(target(si, i))}
        </text>
      );
    });
  };

  const anchor = active ?? 0;
  const anchorTop = stacked ? sums[anchor] : Math.max(0, ...series.map((_, si) => target(si, anchor)));

  return (
    <ChartCard {...shared}>
      <ChartTray ref={plotRef} style={{ height }} role="img" aria-labelledby={card.label ? labelId : undefined} {...focusProps}>
        {n === 0 && <TrayState loading={loading} text={card.emptyText} />}
        {width > 0 && n > 0 && (
          <svg width={width} height={height} className="absolute inset-0 block overflow-visible">
            {loading && <style>{BREATHE_CSS}</style>}
            <defs>
              <PopoutGradient id={`${uid}-pop`} />
            </defs>
            <YGrid ticks={ticks} y={yAt} x0={padL} x1={width - PAD.r} format={formatValue} grid={grid} />
            <XLabels labels={data.map((d) => formatX(d[xKey] ?? ""))} x={center} y={height - 10} width={iw} minGap={40} edgeAlign={false} />

            {active != null && (
              <rect x={padL + bw * slotAt(active) + 2} y={PAD.t - 8} width={bw - 4} height={height - PAD.b - PAD.t + 12} rx="8" fill="rgba(255,255,255,0.025)" />
            )}

            {data.map((_, i) => (
              <g
                key={i}
                className={loading ? "v-breathe" : undefined}
                style={{ opacity: dimmed(i) ? 0.4 : 1, transition: active != null ? DIM_IN : DIM_OUT }}
              >
                {slots && (stacked ? [0] : series.map((_, si) => si)).map((si) => <path key={si} d={slotPath(barX(i, si))} fill="#070707" />)}
                {bars(i)}
                {labels(i)}
              </g>
            ))}

            <line x1={padL} x2={width - PAD.r} y1={Math.round(y0) + 0.5} y2={Math.round(y0) + 0.5} stroke="rgba(255,255,255,0.1)" />

            <rect
              x={padL}
              y={0}
              width={iw}
              height={height}
              fill="transparent"
              onPointerMove={onPointer}
              onPointerDown={onPointer}
              onPointerLeave={() => setActive(null)}
            />
            {fills.defs()}
          </svg>
        )}
        {tooltip && width > 0 && n > 0 && !loading && (
          <ChartTooltip
            open={active != null}
            x={center(anchor)}
            y={yAt(anchorTop) - 4}
            bound={width}
            title={formatX(data[anchor]?.[xKey] ?? "")}
            rows={visible.map(({ s, si }) => ({ label: s.label, value: formatValue(target(si, anchor)), tone: toneOf(si), mark: "bar" as const }))}
          />
        )}
      </ChartTray>
    </ChartCard>
  );
});

export default BarChart;
