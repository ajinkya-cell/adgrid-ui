"use client";

import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "../lib/utils";
import type { ChartPaletteInput } from "./palettes";
import { SEMANTIC } from "./palettes";
import { ChartTheme, useChartPalette, usePaletteInput } from "./theme";
import { ChartLookProvider, cssFill, glassShadow, useChartLook, type ChartFillStyle, type ChartPattern } from "./style";

// The shell every chart sits in: a raised card with a quiet top-lit edge, a header (title, a
// headline value and a delta chip), the plot cut into the card as a recessed tray, and a legend.
// A visually hidden table carries the data for screen readers, the way Gauge carries a <meter>.

export type ChartSize = "sm" | "md" | "lg" | "fluid";

export interface LegendItem {
  label: ReactNode;
  tone: number;
  /** The swatch draws the series' real mark. Default "line". */
  mark?: "line" | "bar" | "dot";
  /** A custom fill for "bar" swatches (donut slices, rings). */
  fill?: string;
  /** Interactive legends: the series is hidden / pinned, and what clicking does. */
  hidden?: boolean;
  pinned?: boolean;
  onToggle?: () => void;
  onPin?: () => void;
}

export interface ChartTable {
  columns: string[];
  rows: (string | number)[][];
}

export interface ChartCardProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Card title, and the chart's accessible name. */
  label?: ReactNode;
  /** A line under the title. */
  description?: ReactNode;
  /** The headline number. */
  value?: ReactNode;
  /** Small text beside the headline ("vs last month"). */
  valueCaption?: ReactNode;
  /** Change since the last period; shows as a chip with a status dot and a signed number. */
  delta?: number;
  /** Formats the delta. Default: signed percent with one decimal. */
  formatDelta?: (delta: number) => string;
  /** Whether a rise is good. Set false for latency, churn, cost. Default true. */
  higherIsBetter?: boolean;
  /** Replaces the delta chip in the header's right slot. */
  action?: ReactNode;
  legend?: LegendItem[];
  /** Card width: 320, 440 or 600px, or "fluid" to fill the parent. Default "md". */
  size?: ChartSize;
  /** The data, as a table for screen readers. */
  table?: ChartTable;
  /** Colours: a palette name, a list for one hue per series, or a hex colour. Default mono. */
  palette?: ChartPaletteInput;
  /** Hatch, dots or grid on every series but the popout one, so they read without colour. */
  pattern?: ChartPattern;
  /** Flat (default), a top-to-bottom gradient, or glass (gradient with a lit edge). */
  fillStyle?: ChartFillStyle;
  /** Shows a breathing placeholder; when it turns false the chart morphs into the data. */
  loading?: boolean;
  /** Shown in the plot when there is no data. Default "No data to display". */
  emptyText?: ReactNode;
}

const WIDTH = { sm: 320, md: 440, lg: 600 };
const SUCCESS = SEMANTIC.positive;
const DANGER = SEMANTIC.negative;

const defaultDelta = (d: number) => `${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d).toFixed(1)}%`;

export const ChartCard = forwardRef<HTMLDivElement, ChartCardProps & { labelId?: string }>(function ChartCard(
  {
    label,
    description,
    value,
    valueCaption,
    delta,
    formatDelta = defaultDelta,
    higherIsBetter = true,
    action,
    legend,
    size = "md",
    table,
    labelId,
    palette,
    pattern = "none",
    fillStyle = "flat",
    loading: _loading,
    emptyText: _emptyText,
    className,
    style,
    children,
    ...rest
  },
  ref
) {
  // Re-provide the palette in effect, so swatches, gradients and tooltips inside match the chart.
  const paletteInput = usePaletteInput(palette);
  const trend = delta == null || delta === 0 ? "flat" : (delta > 0) === higherIsBetter ? "good" : "bad";

  return (
    <ChartTheme palette={paletteInput}>
    <ChartLookProvider look={{ pattern, fillStyle }}>
    <div
      {...rest}
      ref={ref}
      data-trend={delta == null ? undefined : trend}
      className={cn(
        "relative flex min-w-0 flex-col overflow-hidden rounded-3xl border border-white/[0.08] p-5",
        "bg-[linear-gradient(180deg,#1b1b1d_0%,#151516_100%)]",
        "shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05),inset_0_-1px_0_0_rgba(0,0,0,0.5),0_14px_30px_-10px_rgba(0,0,0,0.5),0_1px_4px_-1px_rgba(0,0,0,0.35)]",
        size === "fluid" && "w-full",
        className
      )}
      style={size === "fluid" ? style : { width: WIDTH[size], maxWidth: "100%", ...style }}
    >
      {(label || description || action || delta != null) && (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {label && (
              <div id={labelId} className="truncate text-sm font-medium tracking-tight text-neutral-100">
                {label}
              </div>
            )}
            {description && <div className="mt-0.5 truncate text-xs text-neutral-500">{description}</div>}
          </div>
          {action ??
            (delta != null && (
              <span className="flex h-5 shrink-0 items-center gap-1.5 rounded-md border border-white/[0.06] bg-[#070707] px-1.5 text-[11px] font-medium tabular-nums text-neutral-400 shadow-[inset_0_1.5px_3px_rgba(0,0,0,0.85),0_1px_0_rgba(255,255,255,0.05)]">
                <span
                  aria-hidden
                  className="size-[5px] rounded-full bg-neutral-500"
                  style={trend === "flat" ? undefined : { backgroundColor: trend === "good" ? SUCCESS : DANGER }}
                />
                {formatDelta(delta)}
              </span>
            ))}
        </div>
      )}

      {value != null && (
        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-[28px] font-semibold leading-none tracking-[-0.04em] text-neutral-100 tabular-nums">{value}</span>
          {valueCaption && <span className="truncate text-xs text-neutral-500">{valueCaption}</span>}
        </div>
      )}

      {children}

      {legend && legend.length > 0 && (
        <div
          className={cn("mt-3.5 flex flex-wrap", legend.some((l) => l.onToggle) ? "gap-x-1.5 gap-y-1" : "gap-x-4 gap-y-1.5")}
          aria-hidden={legend.some((l) => l.onToggle) ? undefined : true}
        >
          {legend.map((item, i) =>
            item.onToggle ? (
              <button
                key={i}
                type="button"
                aria-pressed={!item.hidden}
                title="Click to show or hide. Shift-click or P to pin."
                onClick={(e) => (e.shiftKey ? item.onPin?.() : item.onToggle?.())}
                onKeyDown={(e) => {
                  if (e.key === "p" || e.key === "P") {
                    e.preventDefault();
                    item.onPin?.();
                  }
                }}
                className={cn(
                  "-mx-0.5 flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs transition-[color,opacity,background-color] duration-150",
                  "hover:bg-white/[0.04] focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40",
                  item.hidden ? "text-neutral-600 opacity-60" : item.pinned ? "bg-white/[0.06] text-neutral-100" : "text-neutral-400"
                )}
              >
                <span className={cn("flex transition-opacity duration-150", item.hidden && "opacity-30")}>
                  <Swatch tone={item.tone} mark={item.mark} fill={item.fill} />
                </span>
                <span className={item.hidden ? "line-through decoration-neutral-600" : undefined}>{item.label}</span>
                {item.pinned && <span className="sr-only">(pinned)</span>}
              </button>
            ) : (
              <span key={i} className="flex items-center gap-1.5 text-xs text-neutral-400">
                <Swatch tone={item.tone} mark={item.mark} fill={item.fill} />
                {item.label}
              </span>
            )
          )}
        </div>
      )}

      {table && (
        <table className="sr-only">
          {typeof label === "string" && <caption>{label}</caption>}
          <thead>
            <tr>
              {table.columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (j === 0 ? <th key={j} scope="row">{cell}</th> : <td key={j}>{cell}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
    </ChartLookProvider>
    </ChartTheme>
  );
});

/** The plot area: a recessed tray cut into the card, one tier darker. */
export const ChartTray = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function ChartTray(
  { className, ...rest },
  ref
) {
  return (
    <div
      {...rest}
      ref={ref}
      className={cn(
        "relative mt-4 rounded-2xl border border-white/[0.05] bg-[#0c0c0d] shadow-[inset_0_2px_6px_rgba(0,0,0,0.8),0_1px_0_rgba(255,255,255,0.05)]",
        "outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-white/40",
        className
      )}
    />
  );
});

/** A legend swatch drawn as the series' own mark. */
export function Swatch({ tone: i, mark = "line", fill }: { tone: number; mark?: LegendItem["mark"]; fill?: string }) {
  const pal = useChartPalette();
  const look = useChartLook();
  const t = pal.tone(i);
  if (mark === "line") {
    return (
      <svg width="16" height="6" aria-hidden className="shrink-0">
        <line x1="1.5" y1="3" x2="14.5" y2="3" stroke={t.stroke} strokeWidth="2" strokeDasharray={t.dash} strokeLinecap="round" />
      </svg>
    );
  }
  const popout = i === 0 && !fill;
  if (mark === "dot" && i % 2 === 1) {
    return <span aria-hidden className="size-2 shrink-0 rounded-full border-[1.5px]" style={{ borderColor: t.stroke }} />;
  }
  return (
    <span
      aria-hidden
      className={cn("size-2 shrink-0", mark === "dot" ? "rounded-full" : "rounded-[2.5px]")}
      style={{
        background:
          fill && !fill.startsWith("url(")
            ? cssFill(fill, look)
            : popout || fill
              ? pal.pop.css
              : cssFill(t.fill, look),
        boxShadow: popout ? undefined : glassShadow(look),
      }}
    />
  );
}

/** The popout gradient, for one SVG. */
export function PopoutGradient({ id, horizontal = false }: { id: string; horizontal?: boolean }) {
  const { pop } = useChartPalette();
  return (
    <linearGradient id={id} x1="0" y1="0" x2={horizontal ? "1" : "0"} y2={horizontal ? "0" : "1"}>
      <stop offset="0%" stopColor={horizontal ? pop.bottom : pop.top} />
      <stop offset="100%" stopColor={horizontal ? pop.top : pop.bottom} />
    </linearGradient>
  );
}

export default ChartCard;
