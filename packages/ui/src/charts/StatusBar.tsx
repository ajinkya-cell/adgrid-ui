"use client";

import { forwardRef, useId, type PointerEvent } from "react";
import { cn } from "../lib/utils";
import { ChartCard, ChartTray, type ChartCardProps } from "./ChartCard";
import { ChartTooltip, SubtleNumber } from "./ChartTooltip";
import { useActiveIndex, useTween, useWidth } from "./hooks";
import { DIM_IN, DIM_OUT } from "./motion";
import { SEMANTIC } from "./palettes";
import { BREATHE_CSS, TrayState, cssFill, type ChartPattern } from "./style";
import { useChartPalette } from "./theme";

// An uptime history: one thin bar per period, coloured by status. Every status but "ok" also gets
// its own texture (hatch, solid, dots), so the strip reads without colour. Hover or arrow keys
// inspect a period; the headline is the share of known periods that were up.

export type StatusKey = "ok" | "degraded" | "down" | "unknown" | (string & {});

export interface StatusDatum {
  /** The period's label: a date, an hour, anything. */
  time: string | number;
  status: StatusKey;
  /** Shown in the tooltip, e.g. "API latency above 2s for 40 min". */
  note?: string;
}

export interface StatusStyle {
  label: string;
  /** Any CSS colour. */
  color?: string;
  /** A texture on top of the colour. Default: none for "ok", hatch, solid or dots for the rest. */
  pattern?: ChartPattern | "solid";
  /** Counts toward uptime. Default: true for "ok" and "degraded". */
  up?: boolean;
}

export interface StatusBarProps extends Omit<ChartCardProps, "legend" | "table" | "children"> {
  data: StatusDatum[];
  /** Labels, colours and textures per status; merged over the defaults. */
  statuses?: Record<string, StatusStyle>;
  /** Bar height in px. Default 34. */
  height?: number;
  /** Space between bars in px. Default 2. */
  barGap?: number;
  /** The uptime percentage as the headline, when `value` isn't set. Default true. */
  showUptime?: boolean;
  /** The key under the strip. Default true. */
  legend?: boolean;
  tooltip?: boolean;
  /** Labels at the strip's two ends. Default: the first and last `time`. */
  startLabel?: string;
  endLabel?: string;
  formatTime?: (time: string | number) => string;
  animateOnMount?: boolean;
}

const PAD = 10;

export const StatusBar = forwardRef<HTMLDivElement, StatusBarProps>(function StatusBar(
  {
    data,
    statuses,
    height = 34,
    barGap = 2,
    showUptime = true,
    legend = true,
    tooltip = true,
    startLabel,
    endLabel,
    formatTime = String,
    animateOnMount = true,
    ...card
  },
  ref
) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const pal = useChartPalette(card.palette);
  const [plotRef, width] = useWidth<HTMLDivElement>();
  const n = data.length;
  const loading = !!card.loading;
  const { active, setActive, focusProps } = useActiveIndex(n);

  // The "ok" colour follows the palette; trouble keeps its meaning in every palette.
  const styles: Record<string, Required<StatusStyle>> = {
    ok: { label: "Operational", color: pal.mono ? SEMANTIC.positive : pal.pop.top, pattern: "none", up: true },
    degraded: { label: "Degraded", color: SEMANTIC.warning, pattern: "hatch", up: true },
    down: { label: "Outage", color: SEMANTIC.negative, pattern: "solid", up: false },
    unknown: { label: "No data", color: "rgb(82 82 82)", pattern: "dots", up: false },
  };
  for (const [k, v] of Object.entries(statuses ?? {})) {
    const base = styles[k] ?? { label: k, color: SEMANTIC.neutral, pattern: "grid" as const, up: false };
    styles[k] = { ...base, ...v } as Required<StatusStyle>;
  }
  const styleOf = (s: string) => styles[s] ?? styles.unknown;
  const paint = (s: string) => {
    const st = styleOf(s);
    if (st.pattern === "none" || st.pattern === "solid") return st.color;
    return cssFill(st.color, { pattern: st.pattern, fillStyle: "flat" });
  };

  const known = data.filter((d) => d.status !== "unknown");
  const upShare = known.length ? known.filter((d) => styleOf(d.status).up).length / known.length : 1;
  const [uptime] = useTween([upShare * 100], false, 0.6);
  // Bars rise in from the left on mount.
  const [grow] = useTween([1], animateOnMount, 0.9);

  const iw = Math.max(1, width - PAD * 2);
  const bw = n ? (iw - barGap * (n - 1)) / n : 0;
  const xAt = (i: number) => PAD + i * (bw + barGap);
  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - rect.left - PAD) / iw) * n);
    setActive(Math.min(Math.max(i, 0), n - 1));
  };

  const labelId = `${uid}-label`;
  const used = Object.keys(styles).filter((k) => data.some((d) => d.status === k));
  const at = active ?? n - 1;

  return (
    <ChartCard
      {...card}
      ref={ref}
      labelId={labelId}
      value={card.value ?? (showUptime && n > 0 && !loading ? <SubtleNumber value={`${uptime.toFixed(2)}%`} /> : undefined)}
      valueCaption={card.valueCaption ?? (showUptime && n > 0 && !loading ? "uptime" : undefined)}
      table={{
        columns: ["time", "status", "note"],
        rows: data.map((d) => [formatTime(d.time), styleOf(d.status).label, d.note ?? ""]),
      }}
    >
      <ChartTray
        ref={plotRef}
        style={{ height: height + PAD * 2 }}
        role="img"
        aria-labelledby={card.label ? labelId : undefined}
        {...focusProps}
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onPointerLeave={() => setActive(null)}
      >
        {(loading || n === 0) && <TrayState loading={loading} text={card.emptyText} />}
        {loading && <style>{BREATHE_CSS}</style>}
        {width > 0 &&
          n > 0 &&
          !loading &&
          data.map((d, i) => {
            const g = Math.min(1, Math.max(0, grow * 1.5 - (i / n) * 0.5));
            return (
              <span
                key={i}
                aria-hidden
                className="absolute rounded-[2px] motion-reduce:![transition:none]"
                style={{
                  left: xAt(i),
                  width: Math.max(1, bw),
                  bottom: PAD,
                  height: height * g,
                  background: paint(d.status),
                  opacity: active != null && active !== i ? 0.4 : 1,
                  transform: active === i ? "scaleY(1.12)" : undefined,
                  transformOrigin: "bottom",
                  transition: `${active != null ? DIM_IN : DIM_OUT}, transform 150ms ease-out`,
                }}
              />
            );
          })}
        {tooltip && width > 0 && n > 0 && !loading && (
          <ChartTooltip
            open={active != null}
            x={xAt(at) + bw / 2}
            y={PAD}
            bound={width}
            title={formatTime(data[at].time)}
            rows={[
              { label: styleOf(data[at].status).label, value: data[at].note ?? "", tone: 0, mark: "bar", fill: styleOf(data[at].status).color },
            ]}
          />
        )}
      </ChartTray>

      {n > 0 && (
        <div className="mt-2 flex items-center justify-between px-1 text-[11px] text-neutral-500">
          <span>{startLabel ?? formatTime(data[0].time)}</span>
          <span>{endLabel ?? formatTime(data[n - 1].time)}</span>
        </div>
      )}

      {legend && used.length > 0 && (
        <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-400">
          {used.map((k) => (
            <li key={k} className="flex items-center gap-1.5">
              <span aria-hidden className={cn("size-2 shrink-0 rounded-[2.5px]")} style={{ background: paint(k) }} />
              {styleOf(k).label}
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
});

export default StatusBar;
