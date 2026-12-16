"use client";

import { forwardRef, useId, type HTMLAttributes } from "react";
import { cn } from "../lib/utils";
import { SubtleNumber } from "./ChartTooltip";
import { useTween, useWidth } from "./hooks";
import { areaPath, barPath, compact, linear, smoothPath } from "./scale";
import type { ChartPaletteInput } from "./palettes";
import { useChartPalette } from "./theme";

// A word-sized chart for stat tiles and table cells: no card, no axes. The line variant ends in a
// pearl on the latest value; the bar variant lights only the latest bar as popout, so "now" is
// the brightest thing in it.

export interface SparklineProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  data: number[];
  variant?: "line" | "area" | "bar";
  /** Height in px. Default 36. */
  height?: number;
  /** Luminance step for the line. Default 0. */
  tone?: number;
  /** Accessible summary, e.g. "Signups, last 14 days, rising". */
  label?: string;
  animateOnMount?: boolean;
  /** Colours, as on the charts. Default mono, or the nearest ChartTheme. */
  palette?: ChartPaletteInput;
  /** The latest value, small, after the line's end. */
  badge?: boolean;
  /** A ring breathing around the latest point, for live data. Line and area only. */
  pulse?: boolean;
  /** Faint marks on the highest and lowest points. Line and area only. */
  extremes?: boolean;
  formatValue?: (value: number) => string;
}

const SPARK_CSS = `
.v-spark-pulse{transform-box:fill-box;transform-origin:center;animation:v-spark-pulse 1.8s ease-out infinite}
@keyframes v-spark-pulse{0%{transform:scale(1);opacity:.55}100%{transform:scale(3);opacity:0}}
@media (prefers-reduced-motion:reduce){.v-spark-pulse{animation:none;opacity:0}}
`;

export const Sparkline = forwardRef<HTMLDivElement, SparklineProps>(function Sparkline(
  {
    data,
    variant = "line",
    height = 36,
    tone: toneIndex = 0,
    label,
    animateOnMount = true,
    palette,
    badge = false,
    pulse = false,
    extremes = false,
    formatValue = compact,
    className,
    style,
    ...rest
  },
  ref
) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const pal = useChartPalette(palette);
  const [boxRef, fullWidth] = useWidth<HTMLDivElement>();
  // Appended values start from the old last value, so a live sparkline slides instead of jumping.
  const shown = useTween(data, animateOnMount, 0.8, (from) => data.map((_, i) => from[Math.min(i, from.length - 1)] ?? 0));
  const n = data.length;
  const badgeText = badge && n > 0 ? formatValue(data[n - 1]) : "";
  // Room for the badge: roughly 6px per character plus a gap.
  const badgeW = badge ? badgeText.length * 6.2 + 10 : 0;
  const width = Math.max(0, fullWidth - badgeW);
  const lo = Math.min(...data, variant === "bar" ? 0 : Infinity);
  const hi = Math.max(...data);
  const t = pal.tone(toneIndex);

  const setRefs = (node: HTMLDivElement | null) => {
    boxRef(node);
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  let body = null;
  if (width > 0 && n > 0) {
    if (variant === "bar") {
      const gap = 2;
      const bw = Math.max(1, (width - gap * (n - 1)) / n);
      const yAt = linear(0, hi || 1, height, 2);
      body = shown.map((v, i) => {
        const y = yAt(Math.max(0, v));
        const last = i === n - 1;
        return (
          <path
            key={i}
            d={barPath(i * (bw + gap), y, bw, Math.max(1.5, height - y), 2, "top")}
            fill={last ? `url(#${uid}-pop)` : pal.mono ? "rgba(255,255,255,0.2)" : pal.slice(3)}
          />
        );
      });
    } else {
      const pad = 5;
      const xAt = (i: number) => pad + (n <= 1 ? 0 : (i / (n - 1)) * (width - pad * 2));
      const yAt = linear(lo, hi === lo ? lo + 1 : hi, height - pad, pad);
      const pts = shown.map((v, i) => [xAt(i), yAt(v)] as const);
      const [ex, ey] = pts[n - 1];
      const hiI = data.indexOf(hi);
      const loI = data.indexOf(lo);
      body = (
        <>
          {pulse && <style>{SPARK_CSS}</style>}
          {variant === "area" && <path d={areaPath(pts, height, true)} fill={`url(#${uid}-a)`} />}
          <path d={smoothPath(pts)} fill="none" stroke={t.stroke} strokeWidth="1.75" strokeDasharray={t.dash} strokeLinecap="round" strokeLinejoin="round" />
          {extremes &&
            n > 2 &&
            [hiI, loI].filter((i, k, a) => i >= 0 && i !== n - 1 && a.indexOf(i) === k).map((i) => (
              <circle key={`x${i}`} cx={pts[i][0]} cy={pts[i][1]} r="1.75" fill="rgb(140 140 140)" />
            ))}
          {pulse && <circle className="v-spark-pulse" cx={ex} cy={ey} r="2.75" fill="none" stroke={t.stroke} strokeWidth="1.25" />}
          <circle cx={ex} cy={ey} r="5" fill="#151516" />
          <circle cx={ex} cy={ey} r="2.75" fill={toneIndex === 0 ? pal.pearl : t.stroke} />
        </>
      );
    }
  }

  return (
    <div
      {...rest}
      ref={setRefs}
      role="img"
      aria-label={label}
      className={cn("relative w-full", className)}
      style={{ height, ...style }}
    >
      {width > 0 && (
        <svg width={width} height={height} className="absolute inset-0 block overflow-visible" aria-hidden>
          <defs>
            <linearGradient id={`${uid}-a`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={t.areaColor} stopOpacity={t.area} />
              <stop offset="100%" stopColor={t.areaColor} stopOpacity="0" />
            </linearGradient>
            <linearGradient id={`${uid}-pop`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={pal.pop.top} />
              <stop offset="100%" stopColor={pal.pop.bottom} />
            </linearGradient>
          </defs>
          {body}
        </svg>
      )}
      {badge && width > 0 && n > 0 && (
        <span
          aria-hidden
          className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 text-[11px] font-medium leading-none tabular-nums text-neutral-200"
        >
          <SubtleNumber value={badgeText} />
        </span>
      )}
    </div>
  );
});

export default Sparkline;
