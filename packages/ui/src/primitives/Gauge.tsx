"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { animate } from "framer-motion";
import { cn } from "../lib/utils";

// A dial of chunky rounded strips in a recessed tray. At rest it is a half dial; pointing at the
// card unrolls it into a full ring, with the top strip staying put while both ends travel down to
// meet. The strip under the pointer zooms in and its neighbours swell and make room (their widths
// share one sweep, so strips never overlap), and the centre reads that strip's value. The card
// keeps its size throughout.
//
// Strips light from `origin` (the minimum, or zero when the range spans it) to the value. `low`,
// `high` and `optimum` work like the native element and show as a status dot and word in the
// header. A real <meter> (visually hidden) sits underneath. Tap opens the ring on touch; with the
// keyboard, focus opens it and the arrow keys step through the strips.

export type GaugeSize = "sm" | "md" | "lg";
export type GaugeStatus = "success" | "warning" | "danger";
export type GaugePalette = "warm" | "mono";

export interface GaugeProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  value: number;
  /** Default 0. */
  min?: number;
  /** Default 100. */
  max?: number;
  /** Where the fill starts. Defaults to 0 when the range spans it, otherwise `min`. */
  origin?: number;
  /** Upper bound of the low region, as on the native <meter>. */
  low?: number;
  /** Lower bound of the high region, as on the native <meter>. */
  high?: number;
  /** The best value. Decides which region reads as good, fair or poor. */
  optimum?: number;
  /** Card title, and the accessible name. */
  label?: ReactNode;
  /** A line under the title. */
  description?: ReactNode;
  /** Small text under the value in the face (a unit, "of 100", "avg"). */
  caption?: ReactNode;
  /** Replaces the caption while a strip is hovered. Default "Reached" / "Not reached". */
  stripCaption?: (value: number, reached: boolean) => ReactNode;
  /** Formats the value in the face and for screen readers. */
  formatValue?: (value: number) => string;
  /** Words for each status, shown beside the dot. */
  statusLabels?: Partial<Record<GaugeStatus, string>>;
  /** Number of strips, 8 to 40. Default 20. */
  segments?: number;
  /** Amber to orange, or greys. Default "warm". */
  palette?: GaugePalette;
  /** Unroll into a full ring on hover, tap or focus. Default true. */
  expandOnHover?: boolean;
  /** Light the strips from the origin on mount. Default true. */
  animateOnMount?: boolean;
  /** Card width: 240, 296 or 352px. Default "md". */
  size?: GaugeSize;
}

// Tray geometry in viewBox units.
const W = 318;
const H = 264;
const CX = W / 2;
const HALF = { cy: 202, r0: 99, r1: 140, start: 180, sweep: 180, gap: 34, text: 172 };
const FULL = { cy: H / 2, r0: 72, r1: 110, start: 90, sweep: 360, gap: 52, text: H / 2 };
const CORNER = 6;
// Zoom of the hovered strip: share of the sweep, reach outward and inward, and how much of it
// each neighbour keeps per step away.
const ZOOM_WIDTH = 0.55;
const ZOOM_OUT = 11;
const ZOOM_IN = 3;
const FALLOFF = 0.45;

const WIDTH = { sm: 240, md: 296, lg: 352 };
const VALUE_TEXT = { sm: "text-[28px]", md: "text-[36px]", lg: "text-[42px]" };
const PALETTE: Record<GaugePalette, [string, string]> = {
  warm: ["#ffc067", "#f0622d"],
  mono: ["#8c8c8f", "#f5f5f5"],
};
const EMPTY = "#222224";
const EMPTY_HOT = "#38383b";
const STATUS_COLOR: Record<GaugeStatus, string> = {
  success: "rgb(126 190 152)",
  warning: "rgb(214 178 106)",
  danger: "rgb(229 115 115)",
};
const STATUS_WORD: Record<GaugeStatus, string> = { success: "Good", warning: "Fair", danger: "Poor" };

// Motion from transitions.dev: smooth-out for things that travel, a small bounce on release.
const EASE_OUT = [0.32, 0.72, 0, 1] as const;
const SMOOTH_OUT = [0.22, 1, 0.36, 1] as const;
const BOUNCE = [0.34, 1.36, 0.64, 1] as const;

// transitions.dev "number subtle change": only the digits that changed cross-fade in place.
const DIGITS_CSS = `
.v-gauge-slot{position:relative;display:inline-block}
.v-gauge-old{position:absolute;inset:0;text-align:center;animation:v-gauge-out 455ms cubic-bezier(0.22,1,0.36,1) both}
.v-gauge-new{display:inline-block;animation:v-gauge-in 455ms cubic-bezier(0.22,1,0.36,1) both}
@keyframes v-gauge-in{from{transform:translateY(calc(0.14em * var(--v-gauge-dir,1)));opacity:0;filter:blur(0.042em)}}
@keyframes v-gauge-out{to{transform:translateY(calc(-0.14em * var(--v-gauge-dir,1)));opacity:0;filter:blur(0.042em)}}
@media (prefers-reduced-motion:reduce){.v-gauge-new{animation:none}.v-gauge-old{display:none}}`;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const RAD = Math.PI / 180;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The dial between half (0) and full (1). */
function dialAt(open: number) {
  const at = (key: keyof typeof HALF) => mix(HALF[key], FULL[key], open);
  return { cy: at("cy"), r0: at("r0"), r1: at("r1"), start: at("start"), sweep: at("sweep"), gap: at("gap") };
}

/** One strip: a ring sector with rounded corners. Angles in degrees. */
function stripPath(cy: number, r0: number, r1: number, a0: number, a1: number) {
  const p = (r: number, a: number) => `${(CX + r * Math.cos(a * RAD)).toFixed(2)} ${(cy + r * Math.sin(a * RAD)).toFixed(2)}`;
  const c = Math.min(CORNER, ((a1 - a0) * RAD * r0) / 2.2, (r1 - r0) / 2.2);
  const o = c / r1 / RAD;
  const i = c / r0 / RAD;
  return (
    `M${p(r1, a0 + o)}A${r1.toFixed(2)} ${r1.toFixed(2)} 0 0 1 ${p(r1, a1 - o)}Q${p(r1, a1)} ${p(r1 - c, a1)}` +
    `L${p(r0 + c, a1)}Q${p(r0, a1)} ${p(r0, a1 - i)}A${r0.toFixed(2)} ${r0.toFixed(2)} 0 0 0 ${p(r0, a0 + i)}` +
    `Q${p(r0, a0)} ${p(r0 + c, a0)}L${p(r1 - c, a0)}Q${p(r1, a0)} ${p(r1, a0 + o)}Z`
  );
}

/** Every strip's path. `zoom` holds 0 to 1 per strip; widths are shares of one fixed sweep. */
function stripPaths(n: number, open: number, zoom: number[]) {
  const d = dialAt(open);
  const gap = d.gap / n;
  const weights = Array.from({ length: n }, (_, i) => 1 + ZOOM_WIDTH * (zoom[i] ?? 0));
  const total = weights.reduce((a, b) => a + b, 0);
  let angle = d.start;
  return weights.map((w, i) => {
    const from = angle;
    angle += (w / total) * d.sweep;
    const z = zoom[i] ?? 0;
    return stripPath(d.cy, d.r0 - ZOOM_IN * z, d.r1 + ZOOM_OUT * z, from + gap / 2, angle - gap / 2);
  });
}

const textShift = (open: number) => `translateY(${(((mix(HALF.text, FULL.text, open) - H / 2) / H) * 100).toFixed(3)}%)`;

// The native <meter> regions: optimum, suboptimal, even less good.
function regionStatus(
  value: number,
  min: number,
  max: number,
  low?: number,
  high?: number,
  optimum?: number
): GaugeStatus | undefined {
  if (low == null && high == null) return undefined;
  const lo = clamp(low ?? min, min, max);
  const hi = clamp(high ?? max, lo, max);
  const opt = clamp(optimum ?? (min + max) / 2, min, max);
  if (opt < lo) return value <= lo ? "success" : value <= hi ? "warning" : "danger";
  if (opt > hi) return value >= hi ? "success" : value >= lo ? "warning" : "danger";
  return value >= lo && value <= hi ? "success" : "warning";
}

/** The first and one-past-last strip lit between two fractions of the scale. */
function litRange(a: number, b: number, n: number): [number, number] {
  if (Math.abs(a - b) < 0.0005) return [0, 0];
  const from = Math.round(Math.min(a, b) * n);
  const to = Math.round(Math.max(a, b) * n);
  if (to > from) return [from, to];
  // Any distance from the origin lights at least one strip, on the value's side.
  const i = clamp(b > a ? from : from - 1, 0, n - 1);
  return [i, i + 1];
}

/** The number in the face. Swaps cross-fade digit by digit unless `live` (already counting). */
function Digits({ text, value, live }: { text: string; value: number; live: boolean }) {
  const [swap, setSwap] = useState({ from: text, to: text, value, live, dir: 1, id: 0 });
  if (text !== swap.to || live !== swap.live) {
    // `swap.live` too, so the frame that ends a count doesn't fade.
    setSwap({ from: live || swap.live ? text : swap.to, to: text, value, live, dir: value >= swap.value ? 1 : -1, id: swap.id + 1 });
  }
  const { from, to, dir, id } = swap;
  if (from === to) return <>{to}</>;
  const aligned = from.length === to.length;
  return (
    <span style={{ ["--v-gauge-dir" as string]: dir }}>
      {[...to].map((ch, i) =>
        aligned && from[i] === ch ? (
          <span key={i}>{ch}</span>
        ) : (
          <span key={`${i}-${id}`} className="v-gauge-slot">
            {aligned && <span className="v-gauge-old">{from[i]}</span>}
            <span className="v-gauge-new">{ch}</span>
          </span>
        )
      )}
    </span>
  );
}

export const Gauge = forwardRef<HTMLDivElement, GaugeProps>(function Gauge(
  {
    value,
    min = 0,
    max = 100,
    origin,
    low,
    high,
    optimum,
    label,
    description,
    caption,
    stripCaption = (_, reached) => (reached ? "Reached" : "Not reached"),
    formatValue,
    statusLabels,
    segments = 20,
    palette = "warm",
    expandOnHover = true,
    animateOnMount = true,
    size = "md",
    className,
    style,
    onPointerEnter,
    onPointerMove,
    onPointerLeave,
    onPointerDown,
    ...rest
  },
  ref
) {
  const span = max - min || 1;
  const bipolar = min < 0 && max > 0;
  const start = clamp(origin ?? (bipolar ? 0 : min), min, max);
  const target = clamp(value, min, max);
  const sign = (v: number) => (bipolar && Math.round(v) > 0 ? "+" : "");
  const format = formatValue ?? ((v: number) => `${sign(v)}${Math.round(v)}`);
  const status = regionStatus(target, min, max, low, high, optimum);
  const statusWord = status ? statusLabels?.[status] ?? STATUS_WORD[status] : undefined;
  const n = clamp(Math.round(segments) || 20, 8, 40);

  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const labelId = `${uid}-label`;

  // The shown value tweens toward the target; the lit strips and the number both read from it.
  const [shown, setShown] = useState(animateOnMount ? start : target);
  const shownRef = useRef(shown);
  useEffect(() => {
    const set = (v: number) => {
      shownRef.current = v;
      setShown(v);
    };
    if (reducedMotion()) {
      set(target);
      return;
    }
    const controls = animate(shownRef.current, target, { duration: 0.7, ease: EASE_OUT, onUpdate: set });
    return () => controls.stop();
  }, [target]);

  // The dial's shape runs outside React: paths are written straight to the DOM on every frame.
  const cardRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const faceRef = useRef<HTMLDivElement>(null);
  const openAmount = useRef(0);
  const zoom = useRef<number[]>([]);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [hot, setHot] = useState(-1);
  const [byKey, setByKey] = useState(false);

  const draw = useCallback(() => {
    const paths = stripPaths(n, openAmount.current, zoom.current);
    svgRef.current?.querySelectorAll("path").forEach((el, i) => el.setAttribute("d", paths[i]));
    if (faceRef.current) faceRef.current.style.transform = textShift(openAmount.current);
  }, [n]);

  useIsoLayoutEffect(draw, [draw]);

  /** The strip under the pointer, read from the resting widths so a zooming strip can't jitter. */
  const hitTest = useCallback(() => {
    const box = svgRef.current?.getBoundingClientRect();
    // Wait until the ring has mostly unrolled, or strips would flicker past the pointer.
    if (!pointer.current || !box?.width || (expandOnHover && openAmount.current < 0.7)) return -1;
    const d = dialAt(openAmount.current);
    const x = ((pointer.current.x - box.left) / box.width) * W - CX;
    const y = ((pointer.current.y - box.top) / box.height) * H - d.cy;
    const r = Math.hypot(x, y);
    if (r < d.r0 - 8 || r > d.r1 + ZOOM_OUT + 6) return -1;
    const turn = (((Math.atan2(y, x) / RAD - d.start) % 360) + 360) % 360;
    return turn < d.sweep ? Math.min(n - 1, Math.floor((turn / d.sweep) * n)) : -1;
  }, [n, expandOnHover]);

  useEffect(() => {
    const to = open && expandOnHover ? 1 : 0;
    if (openAmount.current === to) return;
    const step = (v: number) => {
      openAmount.current = v;
      draw();
      if (to && pointer.current) setHot(hitTest());
    };
    if (reducedMotion()) {
      step(to);
      return;
    }
    const controls = animate(openAmount.current, to, { duration: to ? 0.4 : 0.35, ease: SMOOTH_OUT, onUpdate: step });
    return () => controls.stop();
  }, [open, expandOnHover, draw, hitTest]);

  useEffect(() => {
    const from = Array.from({ length: n }, (_, i) => zoom.current[i] ?? 0);
    const to = from.map((_, i) => (hot < 0 ? 0 : Math.pow(FALLOFF, Math.abs(i - hot))));
    if (from.every((v, i) => v === to[i])) return;
    const step = (t: number) => {
      zoom.current = to.map((v, i) => mix(from[i], v, t));
      draw();
    };
    if (reducedMotion()) {
      step(1);
      return;
    }
    const controls = animate(0, 1, hot < 0 ? { duration: 0.32, ease: BOUNCE, onUpdate: step } : { duration: 0.25, ease: SMOOTH_OUT, onUpdate: step });
    return () => controls.stop();
  }, [hot, n, draw]);

  const close = useCallback(() => {
    pointer.current = null;
    setHot(-1);
    setOpen(false);
  }, []);

  // Touch has no hover, so a tapped ring stays open until a tap lands elsewhere.
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!cardRef.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, close]);

  const track = (e: ReactPointerEvent) => {
    pointer.current = { x: e.clientX, y: e.clientY };
    setByKey(false);
    setOpen(true);
    setHot(hitTest());
  };

  const frac = (v: number) => (clamp(v, min, max) - min) / span;
  const [litFrom, litTo] = litRange(frac(start), frac(shown), n);
  const [endFrom, endTo] = litRange(frac(start), frac(target), n);
  const below = target < start;
  const isLit = (i: number) => i >= litFrom && i < litTo;

  // Colour runs from the origin to the value, by each strip's place in the settled fill.
  const [colorA, colorB] = PALETTE[palette];
  const fillOf = (i: number) => {
    if (!isLit(i)) return i === hot ? EMPTY_HOT : EMPTY;
    const count = endTo - endFrom;
    const place = below ? endTo - 1 - i : i - endFrom;
    const t = count > 1 ? clamp(place / (count - 1), 0, 1) : 1;
    return `color-mix(in oklab, ${colorA}, ${colorB} ${Math.round(t * 100)}%)`;
  };

  // A strip reads as its far edge from the origin; the last lit one never claims past the value.
  const stripValue = (i: number) => {
    const left = min + (i / n) * span;
    const right = min + ((i + 1) / n) * span;
    if ((left + right) / 2 < start) return isLit(i) ? Math.max(left, target) : left;
    return isLit(i) ? Math.min(right, target) : right;
  };

  const hovering = hot >= 0 && hot < n;
  const faceValue = hovering ? stripValue(hot) : shown;
  const faceCaption = hovering ? stripCaption(faceValue, isLit(hot)) : caption;

  const onKeyDown = (e: KeyboardEvent) => {
    const from = hot < 0 ? (below ? endFrom : endTo - 1) : hot;
    const next: Record<string, number> = {
      ArrowRight: hot < 0 ? from : hot + 1,
      ArrowUp: hot < 0 ? from : hot + 1,
      ArrowLeft: hot < 0 ? from : hot - 1,
      ArrowDown: hot < 0 ? from : hot - 1,
      Home: 0,
      End: n - 1,
    };
    // Keys the gauge uses stay here, so page shortcuts on the same keys don't fire too.
    if (e.key === "Escape" && open) {
      e.stopPropagation();
      close();
    } else if (e.key in next) {
      e.preventDefault();
      e.stopPropagation();
      pointer.current = null;
      setByKey(true);
      setOpen(true);
      setHot(clamp(next[e.key], 0, n - 1));
    }
  };

  return (
    <div
      {...rest}
      ref={(node) => {
        cardRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      data-status={status ?? "neutral"}
      data-state={open ? "open" : "closed"}
      onPointerEnter={(e) => {
        onPointerEnter?.(e);
        if (e.pointerType !== "touch") track(e);
      }}
      onPointerMove={(e) => {
        onPointerMove?.(e);
        if (e.pointerType !== "touch") track(e);
      }}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        if (e.pointerType === "touch") track(e);
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e);
        if (e.pointerType !== "touch") close();
      }}
      className={cn(
        "relative flex select-none flex-col rounded-3xl border border-white/[0.08] p-2",
        "bg-[linear-gradient(180deg,#1b1b1d_0%,#151516_100%)]",
        "shadow-[inset_0_1.5px_0_0_rgba(255,255,255,0.08),inset_0_-1px_0_0_rgba(0,0,0,0.5),0_14px_30px_-10px_rgba(0,0,0,0.5),0_1px_4px_-1px_rgba(0,0,0,0.35)]",
        className
      )}
      style={{ width: WIDTH[size], maxWidth: "100%", ...style }}
    >
      <meter
        className="sr-only"
        min={min}
        max={max}
        low={low}
        high={high}
        optimum={optimum}
        value={target}
        aria-labelledby={label ? labelId : undefined}
        aria-label={label ? undefined : rest["aria-label"]}
        aria-valuetext={statusWord ? `${format(target)}, ${statusWord}` : format(target)}
      />

      {(label || description || statusWord) && (
        <div className="flex items-start justify-between gap-3 px-3 pb-3 pt-2">
          <div className="min-w-0">
            {label && (
              <div id={labelId} className="truncate text-sm font-medium tracking-tight text-neutral-100">
                {label}
              </div>
            )}
            {description && <div className="mt-0.5 truncate text-xs text-neutral-500">{description}</div>}
          </div>
          {statusWord && status && (
            <span className="flex h-5 shrink-0 items-center gap-1.5 text-xs text-neutral-400">
              <span
                className="size-1.5 rounded-full transition-colors duration-150"
                style={{ backgroundColor: STATUS_COLOR[status] }}
              />
              {statusWord}
            </span>
          )}
        </div>
      )}

      <div
        role="group"
        tabIndex={expandOnHover ? 0 : undefined}
        aria-label="Scale. Use the arrow keys to read each step."
        onKeyDown={expandOnHover ? onKeyDown : undefined}
        onFocus={(e: FocusEvent<HTMLDivElement>) => {
          if (e.currentTarget.matches(":focus-visible")) setOpen(true);
        }}
        onBlur={close}
        className="relative overflow-hidden rounded-2xl bg-[#0c0c0d] outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-white/40"
        style={{ aspectRatio: `${W} / ${H}` }}
      >
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden>
          {stripPaths(n, 0, []).map((d, i) => (
            <path key={i} d={d} style={{ fill: fillOf(i), transition: "fill 150ms ease-out" }} />
          ))}
        </svg>

        <style>{DIGITS_CSS}</style>
        <div
          ref={faceRef}
          aria-hidden
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center"
          style={{ transform: textShift(0) }}
        >
          <span className={cn(VALUE_TEXT[size], "whitespace-nowrap font-semibold leading-none tracking-[-0.045em] text-neutral-100 tabular-nums")}>
            <Digits text={format(faceValue)} value={faceValue} live={!hovering && shown !== target} />
          </span>
          {faceCaption != null && <span className="mt-2 text-xs text-neutral-500">{faceCaption}</span>}
        </div>
        <span className="sr-only" aria-live="polite">
          {hovering && byKey ? <>{format(faceValue)}, {faceCaption}</> : null}
        </span>
      </div>
    </div>
  );
});

export default Gauge;
