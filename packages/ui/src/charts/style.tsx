"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

// Shared look and state for the charts:
// - fills: flat (the original), a top-to-bottom gradient, or "glass" (gradient plus a lit edge),
//   and patterns (hatch, dots, grid) so series can be told apart without colour. The popout
//   series always stays solid.
// - which series are hidden or pinned from the legend.
// - the tray's loading and empty states.

export type ChartPattern = "none" | "hatch" | "dots" | "grid";
export type ChartFillStyle = "flat" | "gradient" | "glass";

export interface ChartLook {
  pattern: ChartPattern;
  fillStyle: ChartFillStyle;
}

const LookContext = createContext<ChartLook>({ pattern: "none", fillStyle: "flat" });

export function ChartLookProvider({ look, children }: { look: ChartLook; children: ReactNode }) {
  return <LookContext.Provider value={look}>{children}</LookContext.Provider>;
}

export const useChartLook = () => useContext(LookContext);

const TILE = 6;
const fade = (color: string, pct: number) => `color-mix(in srgb, ${color} ${pct}%, transparent)`;

/** CSS background for a series swatch, track or HTML bar. */
export function cssFill(color: string, look: ChartLook, { popout = false, horizontal = false } = {}): string {
  if (popout) return color;
  const { pattern, fillStyle } = look;
  if (pattern === "hatch") return `repeating-linear-gradient(45deg, ${color} 0 1.25px, transparent 1.25px ${TILE}px), ${fade(color, 30)}`;
  if (pattern === "dots") return `radial-gradient(circle, ${color} 1px, transparent 1.3px) 0 0 / ${TILE}px ${TILE}px, ${fade(color, 22)}`;
  if (pattern === "grid")
    return `linear-gradient(${color} 1px, transparent 1px) 0 0 / ${TILE}px ${TILE}px, linear-gradient(90deg, ${color} 1px, transparent 1px) 0 0 / ${TILE}px ${TILE}px, ${fade(color, 22)}`;
  if (fillStyle !== "flat") return `linear-gradient(${horizontal ? "90deg" : "180deg"}, ${horizontal ? fade(color, 40) : color}, ${horizontal ? color : fade(color, 40)})`;
  return color;
}

/** Inset highlight for "glass" HTML fills. */
export const glassShadow = (look: ChartLook) => (look.fillStyle === "glass" ? "inset 0 1px 0 rgba(255,255,255,0.28)" : undefined);

/**
 * SVG fills for one chart. Call `fill()` while drawing, then render `defs()` last inside the
 * <svg>, so every pattern and gradient that was asked for gets defined.
 */
export function useSvgFills(uid: string, look: ChartLook) {
  const wanted = new Map<string, ReactNode>();
  let n = 0;
  const keyOf = new Map<string, string>();

  const idFor = (kind: string, color: string, horizontal: boolean) => {
    const k = `${kind}|${color}|${horizontal ? 1 : 0}`;
    let id = keyOf.get(k);
    if (!id) {
      id = `${uid}-f${n++}`;
      keyOf.set(k, id);
      wanted.set(id, def(id, kind, color, horizontal));
    }
    return id;
  };

  /** The fill for a shape of this colour; popout shapes keep their own paint. */
  const fill = (color: string, { popout = false, horizontal = false } = {}) => {
    if (popout) return color;
    if (look.pattern !== "none") return `url(#${idFor(look.pattern, color, false)})`;
    if (look.fillStyle !== "flat") return `url(#${idFor("grad", color, horizontal)})`;
    return color;
  };

  /** A lit edge for "glass": a faint stroke on the shape. */
  const bevel = look.fillStyle === "glass" ? { stroke: "rgba(255,255,255,0.16)", strokeWidth: 0.75 } : {};

  const defs = () => (wanted.size ? <defs>{[...wanted.values()]}</defs> : null);
  return { fill, bevel, defs };
}

function def(id: string, kind: string, color: string, horizontal: boolean): ReactNode {
  if (kind === "grad") {
    return (
      <linearGradient key={id} id={id} x1="0" y1="0" x2={horizontal ? "1" : "0"} y2={horizontal ? "0" : "1"}>
        <stop offset="0%" stopColor={color} stopOpacity={horizontal ? 0.4 : 1} />
        <stop offset="100%" stopColor={color} stopOpacity={horizontal ? 1 : 0.4} />
      </linearGradient>
    );
  }
  return (
    <pattern key={id} id={id} width={TILE} height={TILE} patternUnits="userSpaceOnUse" patternTransform={kind === "hatch" ? "rotate(45)" : undefined}>
      <rect width={TILE} height={TILE} fill={color} fillOpacity={kind === "hatch" ? 0.3 : 0.22} />
      {kind === "hatch" && <rect width="1.4" height={TILE} fill={color} />}
      {kind === "dots" && <circle cx={TILE / 2} cy={TILE / 2} r="1.1" fill={color} />}
      {kind === "grid" && <path d={`M0 0.5H${TILE}M0.5 0V${TILE}`} stroke={color} strokeWidth="1" />}
    </pattern>
  );
}

/* ── Series visibility: hide and pin from the legend ─────────────── */

export interface SeriesStateProps {
  /** Clicking a legend item hides or shows its series; Shift-click (or P) pins it. Default true. */
  interactiveLegend?: boolean;
  /** Controlled: the keys of hidden series. */
  hiddenSeries?: string[];
  /** Controlled: the key of the pinned series, or null. */
  pinnedSeries?: string | null;
  onSeriesToggle?: (key: string, visible: boolean) => void;
  onSeriesPin?: (key: string | null) => void;
}

export function useSeriesState(keys: string[], props: SeriesStateProps) {
  const [ownHidden, setOwnHidden] = useState<string[]>([]);
  const [ownPinned, setOwnPinned] = useState<string | null>(null);
  const hidden = props.hiddenSeries ?? ownHidden;
  const pinned = props.pinnedSeries !== undefined ? props.pinnedSeries : ownPinned;
  const isHidden = (k: string) => hidden.includes(k);

  const toggle = (k: string) => {
    const nowHidden = !isHidden(k);
    // Never hide the last visible series.
    if (nowHidden && keys.filter((x) => !isHidden(x)).length <= 1) return;
    setOwnHidden(nowHidden ? [...hidden, k] : hidden.filter((x) => x !== k));
    if (nowHidden && pinned === k) {
      setOwnPinned(null);
      props.onSeriesPin?.(null);
    }
    props.onSeriesToggle?.(k, !nowHidden);
  };
  const pin = (k: string) => {
    const next = pinned === k ? null : k;
    setOwnPinned(next);
    props.onSeriesPin?.(next);
  };

  /** 0 when hidden, dimmed when another series is pinned, else 1. */
  const opacity = (k: string) => (isHidden(k) ? 0 : pinned && pinned !== k ? 0.3 : 1);
  const interactive = props.interactiveLegend !== false && keys.length > 1;

  return { isHidden, pinned, toggle, pin, opacity, interactive };
}

/* ── Tray states ─────────────────────────────────────────────────── */

export const BREATHE_CSS = `
.v-breathe{animation:v-breathe 1.6s ease-in-out infinite}
@keyframes v-breathe{0%,100%{opacity:.35}50%{opacity:.8}}
@media (prefers-reduced-motion:reduce){.v-breathe{animation:none;opacity:.5}}
`;

/** What the tray shows with no data: a breathing line while loading, else a quiet message. */
export function TrayState({ loading, text = "No data to display" }: { loading?: boolean; text?: ReactNode }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center px-6" role={loading ? "status" : undefined}>
      <style>{BREATHE_CSS}</style>
      {loading ? (
        <>
          <span className="v-breathe h-[2px] w-2/3 rounded-full bg-white/40" aria-hidden />
          <span className="sr-only">Loading</span>
        </>
      ) : (
        <span className="text-xs text-neutral-500">{text}</span>
      )}
    </div>
  );
}
