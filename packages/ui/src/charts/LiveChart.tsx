"use client";

import { forwardRef, useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { cn } from "../lib/utils";
import { labelWidth } from "./axes";
import { ChartCard, ChartTray, type ChartCardProps } from "./ChartCard";
import { ChartTooltip, SubtleNumber } from "./ChartTooltip";
import { useWidth } from "./hooks";
import { SEMANTIC } from "./palettes";
import { compact, niceDomain } from "./scale";
import { TrayState } from "./style";
import { useChartPalette } from "./theme";

// A line that scrolls in real time, drawn on a canvas. The right edge is "now": the time axis
// slides left every frame, the y-axis eases to fit what's on screen, and the line's tip eases
// toward each new value instead of jumping. A value pill rides the tip with a momentum arrow,
// and a ring breathes around it while data is live. Hover reads any past point.

export interface LivePoint {
  /** Milliseconds since the epoch (Date.now()). */
  time: number;
  value: number;
}

export interface LiveWindow {
  label: string;
  /** Window length in ms. */
  ms: number;
}

export interface LiveChartProps extends Omit<ChartCardProps, "legend" | "table" | "children" | "fillStyle"> {
  /** Points in time order. Append as data arrives; old points can stay, only the window is drawn. */
  data: LivePoint[];
  /** The time-window buttons. Default 30s, 1m, 5m. Pass [] to hide them. */
  windows?: LiveWindow[];
  /** The window shown, in ms (controlled). */
  window?: number;
  /** The first window, uncontrolled. Default: the middle button, or 60s. */
  defaultWindow?: number;
  onWindowChange?: (ms: number) => void;
  /** Plot height in px. Default 200. */
  height?: number;
  /** Freeze the time axis where it is. */
  paused?: boolean;
  /** A value pill at the line's tip. Default true. */
  badge?: boolean;
  /** A ring breathing around the tip. Default true. */
  pulse?: boolean;
  /** An up/down arrow in the pill, from the trend over the last stretch of the window. Default true. */
  momentum?: boolean;
  /** A wash under the line. Default true. */
  fill?: boolean;
  grid?: boolean;
  tooltip?: boolean;
  /** How quickly the tip and axis catch up, in ms. Default 160. */
  smoothing?: number;
  formatValue?: (value: number) => string;
  formatTime?: (time: number) => string;
}

const PAD = { t: 14, b: 24 };
const BADGE_W = 70;
const DEFAULT_WINDOWS: LiveWindow[] = [
  { label: "30s", ms: 30_000 },
  { label: "1m", ms: 60_000 },
  { label: "5m", ms: 300_000 },
];
const TIME_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600].map((s) => s * 1000);
const clockTime = (t: number) =>
  new Date(t).toLocaleTimeString(undefined, { hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit" });

type Trend = "up" | "down" | "flat";

export const LiveChart = forwardRef<HTMLDivElement, LiveChartProps>(function LiveChart(
  {
    data,
    windows = DEFAULT_WINDOWS,
    window: windowProp,
    defaultWindow,
    onWindowChange,
    height = 200,
    paused = false,
    badge = true,
    pulse = true,
    momentum = true,
    fill = true,
    grid = true,
    tooltip = true,
    smoothing = 160,
    formatValue = compact,
    formatTime = clockTime,
    ...card
  },
  ref
) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const pal = useChartPalette(card.palette);
  const [plotRef, width] = useWidth<HTMLDivElement>();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const loading = !!card.loading;
  const n = data.length;

  const [ownWindow, setOwnWindow] = useState(defaultWindow ?? windows[Math.floor(windows.length / 2)]?.ms ?? 60_000);
  const win = windowProp ?? ownWindow;
  const pickWindow = (ms: number) => {
    if (windowProp == null) setOwnWindow(ms);
    onWindowChange?.(ms);
  };

  const latest = n ? data[n - 1].value : 0;
  // Momentum: the latest value against where the line was a sixth of a window ago.
  const trend: Trend = (() => {
    if (n < 2) return "flat";
    const cut = data[n - 1].time - win / 6;
    let ref = data[0];
    for (let i = n - 1; i >= 0; i--) {
      if (data[i].time <= cut) {
        ref = data[i];
        break;
      }
    }
    const inWin = data.filter((p) => p.time >= data[n - 1].time - win).map((p) => p.value);
    const span = Math.max(...inWin) - Math.min(...inWin) || Math.abs(latest) || 1;
    const d = latest - ref.value;
    return Math.abs(d) < span * 0.04 ? "flat" : d > 0 ? "up" : "down";
  })();

  // Tick labels need a width before drawing; size them from the data in the window.
  const now0 = n ? data[n - 1].time : 0;
  const winVals = data.filter((p) => p.time >= now0 - win).map((p) => p.value);
  const guess = niceDomain(winVals.length ? Math.min(...winVals) : 0, winVals.length ? Math.max(...winVals) : 1, 4);
  const padL = labelWidth(guess.ticks.map(formatValue));
  const padR = badge ? BADGE_W : 12;

  const [hover, setHover] = useState<{ x: number; i: number } | null>(null);
  const hoverX = useRef<number | null>(null);

  // Everything the frame loop reads, refreshed on every render without restarting the loop.
  const live = useRef({ data, win, paused, loading, latest, padL, padR, height, width, pulse, fill, grid, smoothing, formatValue, formatTime, pal });
  live.current = { data, win, paused, loading, latest, padL, padR, height, width, pulse, fill, grid, smoothing, formatValue, formatTime, pal };
  const pausedAt = useRef<number | null>(null);
  if (paused && pausedAt.current == null) pausedAt.current = Date.now();
  if (!paused) pausedAt.current = null;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width <= 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const font = getComputedStyle(canvas).fontFamily || "system-ui, sans-serif";
    const st = { lo: NaN, hi: NaN, shown: NaN, last: performance.now(), hoverI: -1 };
    let raf = 0;

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const L = live.current;
      const dt = Math.min(100, t - st.last);
      st.last = t;
      const dpr = window.devicePixelRatio || 1;
      const W = L.width;
      const H = L.height;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const x0 = L.padL;
      const x1 = W - L.padR;
      const iw = Math.max(1, x1 - x0);
      const y0 = PAD.t;
      const y1 = H - PAD.b;
      const ih = Math.max(1, y1 - y0);
      const tone = L.pal.tone(0);

      if (L.loading || !L.data.length) {
        if (L.loading) {
          // A flat line breathing mid-plot.
          ctx.globalAlpha = reduce ? 0.3 : 0.22 + 0.18 * (0.5 + 0.5 * Math.sin(t / 420));
          ctx.strokeStyle = tone.stroke;
          ctx.lineWidth = 2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(x0, (y0 + y1) / 2);
          ctx.lineTo(x1, (y0 + y1) / 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (badgeRef.current) badgeRef.current.style.opacity = "0";
        return;
      }

      const now = pausedAt.current ?? Date.now();
      const from = now - L.win;
      const pts = L.data.filter((p) => p.time >= from - L.win * 0.05);
      const vals = pts.map((p) => p.value).concat(L.latest);
      let tlo = Math.min(...vals);
      let thi = Math.max(...vals);
      const span = thi - tlo || Math.abs(thi) * 0.1 || 1;
      tlo -= span * 0.14;
      thi += span * 0.14;
      const k = reduce || Number.isNaN(st.lo) ? 1 : 1 - Math.exp(-dt / Math.max(16, L.smoothing * 2));
      const kTip = reduce || Number.isNaN(st.shown) ? 1 : 1 - Math.exp(-dt / Math.max(16, L.smoothing));
      st.lo = Number.isNaN(st.lo) ? tlo : st.lo + (tlo - st.lo) * k;
      st.hi = Number.isNaN(st.hi) ? thi : st.hi + (thi - st.hi) * k;
      st.shown = Number.isNaN(st.shown) ? L.latest : st.shown + (L.latest - st.shown) * kTip;

      const xOf = (time: number) => x0 + (1 - (now - time) / L.win) * iw;
      const yOf = (v: number) => y0 + (1 - (v - st.lo) / (st.hi - st.lo || 1)) * ih;
      ctx.font = `10px ${font}`;
      ctx.textBaseline = "middle";

      // Y grid: ticks from the eased range, so they glide with it.
      const { ticks } = niceDomain(st.lo, st.hi, 4);
      for (const tk of ticks) {
        if (tk < st.lo || tk > st.hi) continue;
        const y = Math.round(yOf(tk)) + 0.5;
        if (L.grid) {
          ctx.strokeStyle = "rgba(255,255,255,0.05)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x0, y);
          ctx.lineTo(x1, y);
          ctx.stroke();
        }
        ctx.fillStyle = "rgb(115,115,115)";
        ctx.textAlign = "right";
        ctx.fillText(L.formatValue(tk), x0 - 8, y);
      }

      // Time labels sit on round clock times, so they slide left with the data.
      const step = TIME_STEPS.find((s) => L.win / s <= 5) ?? TIME_STEPS[TIME_STEPS.length - 1];
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      for (let tt = Math.ceil(from / step) * step; tt <= now; tt += step) {
        const x = xOf(tt);
        const edge = Math.min(x - x0, x1 - x) / 28;
        if (edge <= 0) continue;
        ctx.globalAlpha = Math.min(1, edge);
        ctx.fillStyle = "rgb(115,115,115)";
        ctx.fillText(L.formatTime(tt), x, H - 8);
      }
      ctx.globalAlpha = 1;

      // The line: through the points, then on to the eased tip at "now".
      const tipX = x1;
      const tipY = yOf(st.shown);
      const path: [number, number][] = pts.filter((p) => p.time < now).map((p) => [xOf(p.time), yOf(p.value)]);
      path.push([tipX, tipY]);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, 0, iw + 1, H);
      ctx.clip();
      const trace = () => {
        ctx.beginPath();
        ctx.moveTo(path[0][0], path[0][1]);
        for (let i = 1; i < path.length - 1; i++) {
          const mx = (path[i][0] + path[i + 1][0]) / 2;
          const my = (path[i][1] + path[i + 1][1]) / 2;
          ctx.quadraticCurveTo(path[i][0], path[i][1], mx, my);
        }
        ctx.lineTo(path[path.length - 1][0], path[path.length - 1][1]);
      };
      if (L.fill && path.length > 1) {
        trace();
        ctx.lineTo(tipX, y1);
        ctx.lineTo(path[0][0], y1);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, withAlpha(tone.areaColor, tone.area));
        g.addColorStop(1, withAlpha(tone.areaColor, 0));
        ctx.fillStyle = g;
        ctx.fill();
      }
      trace();
      ctx.strokeStyle = tone.stroke;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.stroke();
      ctx.restore();

      // A faint guide from the tip to the pill.
      ctx.setLineDash([2, 3]);
      ctx.strokeStyle = "rgba(255,255,255,0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x0, Math.round(tipY) + 0.5);
      ctx.lineTo(tipX, Math.round(tipY) + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      // Hover: the nearest past point.
      const hx = hoverX.current;
      if (hx != null && pts.length) {
        let best = 0;
        for (let i = 1; i < pts.length; i++) if (Math.abs(xOf(pts[i].time) - hx) < Math.abs(xOf(pts[best].time) - hx)) best = i;
        const px = xOf(pts[best].time);
        const py = yOf(pts[best].value);
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.beginPath();
        ctx.moveTo(Math.round(px) + 0.5, y0 - 6);
        ctx.lineTo(Math.round(px) + 0.5, y1);
        ctx.stroke();
        dot(ctx, px, py, 3.25, L.pal.pearl);
        const gi = L.data.indexOf(pts[best]);
        if (gi !== st.hoverI) {
          st.hoverI = gi;
          setHover({ x: px, i: gi });
        }
      } else if (st.hoverI !== -1) {
        st.hoverI = -1;
        setHover(null);
      }

      // The tip: a breathing ring while live, and the pearl.
      if (L.pulse && !reduce && !L.paused) {
        const ph = (t % 1700) / 1700;
        ctx.strokeStyle = withAlpha(tone.stroke, 0.55 * (1 - ph));
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 3.5 + ph * 11, 0, Math.PI * 2);
        ctx.stroke();
      }
      dot(ctx, tipX, tipY, 3.5, L.pal.pearl);

      if (badgeRef.current) {
        badgeRef.current.style.opacity = "1";
        badgeRef.current.style.transform = `translateY(${tipY}px) translateY(-50%)`;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [width]);

  const onPointer = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    hoverX.current = x >= padL && x <= width - padR ? x : null;
  };
  const clearHover = () => {
    hoverX.current = null;
  };

  const labelId = `${uid}-label`;
  const recent = data.slice(-30);
  const arrow = trend === "up" ? "▲" : trend === "down" ? "▼" : "";
  const trendColor = trend === "up" ? SEMANTIC.positive : trend === "down" ? SEMANTIC.negative : undefined;
  const winLabel = windows.find((w) => w.ms === win)?.label;

  const windowButtons =
    windows.length > 0 ? (
      <div
        role="radiogroup"
        aria-label="Time window"
        className="flex items-center gap-0.5 rounded-full border border-white/[0.06] bg-[#0c0c0d] p-0.5 shadow-[inset_0_1px_3px_rgba(0,0,0,0.8),0_1px_0_rgba(255,255,255,0.04)]"
      >
        {windows.map((w) => (
          <button
            key={w.ms}
            type="button"
            role="radio"
            aria-checked={w.ms === win}
            onClick={() => pickWindow(w.ms)}
            className={cn(
              "h-6 rounded-full px-2.5 text-[11px] font-medium tabular-nums outline-none transition-colors duration-150",
              "focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40",
              w.ms === win
                ? "bg-gradient-to-b from-white/[0.12] to-white/[0.06] text-neutral-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(0,0,0,0.6)]"
                : "text-neutral-500 hover:text-neutral-300"
            )}
          >
            {w.label}
          </button>
        ))}
      </div>
    ) : undefined;

  return (
    <ChartCard
      {...card}
      ref={ref}
      labelId={labelId}
      value={card.value ?? (n && !loading ? <SubtleNumber value={formatValue(latest)} /> : loading ? "—" : undefined)}
      valueCaption={
        card.valueCaption ??
        (loading ? "connecting" : paused ? "paused" : (
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="relative inline-flex size-1.5">
              <span className="absolute inset-0 animate-ping rounded-full opacity-60 motion-reduce:hidden" style={{ background: SEMANTIC.positive }} />
              <span className="relative size-1.5 rounded-full" style={{ background: SEMANTIC.positive }} />
            </span>
            live{winLabel ? ` · ${winLabel}` : ""}
          </span>
        ))
      }
      action={card.action ?? windowButtons}
      table={{ columns: ["time", "value"], rows: recent.map((p) => [formatTime(p.time), formatValue(p.value)]) }}
    >
      <ChartTray
        ref={plotRef}
        style={{ height }}
        role="img"
        aria-labelledby={card.label ? labelId : undefined}
        aria-live="off"
        onPointerMove={onPointer}
        onPointerDown={onPointer}
        onPointerLeave={clearHover}
      >
        {!loading && n === 0 && <TrayState text={card.emptyText ?? "Waiting for data"} />}
        {loading && <span className="sr-only" role="status">Loading</span>}
        <canvas ref={canvasRef} aria-hidden className="absolute inset-0 block" style={{ width: width || "100%", height }} />
        {badge && (
          <div
            ref={badgeRef}
            aria-hidden
            className="pointer-events-none absolute right-1.5 top-0 flex items-center"
            style={{ opacity: 0, transition: "opacity 200ms ease-out" }}
          >
            <span className="size-0 border-y-[4px] border-r-[5px] border-y-transparent" style={{ borderRightColor: pal.pop.top }} />
            <span
              className="flex items-center gap-1 rounded-[5px] px-1.5 py-[3px] text-[10.5px] font-semibold leading-none tabular-nums text-[#0c0c0d] shadow-[0_4px_10px_-4px_rgba(0,0,0,0.8)]"
              style={{ background: pal.pop.css }}
            >
              {momentum && arrow && (
                <span className="text-[8px]" style={{ color: trendColor, filter: "brightness(0.55) saturate(1.6)" }}>
                  {arrow}
                </span>
              )}
              <SubtleNumber value={formatValue(latest)} />
            </span>
          </div>
        )}
        {tooltip && hover && data[hover.i] && (
          <ChartTooltip
            open
            x={hover.x}
            y={PAD.t}
            bound={width}
            title={formatTime(data[hover.i].time)}
            rows={[{ label: card.label ?? "Value", value: formatValue(data[hover.i].value), tone: 0 }]}
          />
        )}
      </ChartTray>
    </ChartCard>
  );
});

/** A pearl seated in a ring of the tray's colour. */
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = "#0c0c0d";
  ctx.beginPath();
  ctx.arc(x, y, r + 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Any CSS colour with a new alpha: hex, rgb() or rgba(). */
function withAlpha(color: string, a: number) {
  if (color.startsWith("#")) {
    const h = color.length === 4 ? color.slice(1).replace(/./g, (c) => c + c) : color.slice(1, 7);
    return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
  }
  const m = color.match(/[\d.]+/g);
  if (!m || m.length < 3) return color;
  const base = m.length > 3 ? Number(m[3]) : 1;
  return `rgba(${m[0]},${m[1]},${m[2]},${base * a})`;
}

export default LiveChart;
