"use client";

import { useCallback, useEffect, useMemo, useRef, type CSSProperties, type HTMLAttributes, type PointerEvent } from "react";
import { cn } from "../lib/utils";

// Text whose stroke weight travels through it letter by letter. Every glyph is its own span on a
// variable font, so weight is a continuous axis, not a jump between files. Three ways to drive it:
//   wave   — a swell rolls from the first letter to the last, rests, and rolls again
//   hover  — pointer in: the weight sweeps on letter by letter and holds; pointer out: it sweeps back
//   cursor — each letter's weight follows how close the pointer is to it, like a magnifier
// Timing follows the transitions.dev motion scale: 40ms stagger, ease-in-out for the swell,
// smooth-out (0.22, 1, 0.36, 1) for hover sweeps.

export type WeightWaveFont = "roboto-flex" | "fraunces" | "jetbrains-mono";
export type WeightWaveMode = "wave" | "hover" | "cursor";
export type WeightWaveDirection = "ltr" | "rtl" | "center";

export interface WeightWaveTextProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** The text to render. */
  text?: string;
  /** Variable font: a wide-range grotesk, a soft display serif or a mono. */
  font?: WeightWaveFont;
  /** What drives the weight. */
  mode?: WeightWaveMode;
  /** Resting weight. Clamped to the font's range. */
  minWeight?: number;
  /** Peak weight. Clamped to the font's range. */
  maxWeight?: number;
  /** Time for one letter to swell and settle (wave) or to change weight (hover), in ms. */
  duration?: number;
  /** Offset between neighbouring letters, in ms. */
  stagger?: number;
  /** Rest between waves, in ms (wave mode). */
  pause?: number;
  /** Which way the weight travels. `center` starts in the middle and spreads out. */
  direction?: WeightWaveDirection;
  /** Pointer reach in letters (cursor mode). */
  radius?: number;
  /** Reserve each letter's heaviest width, so the line never shifts as weights change. */
  stable?: boolean;
  /** Font size: a number in px or any CSS length. */
  size?: number | string;
}

const FONTS: Record<WeightWaveFont, { family: string; min: number; max: number; css: string }> = {
  "roboto-flex": {
    family: "'Roboto Flex', system-ui, sans-serif",
    min: 100,
    max: 1000,
    css: "https://fonts.googleapis.com/css2?family=Roboto+Flex:opsz,wght@8..144,100..1000&display=swap",
  },
  fraunces: {
    family: "'Fraunces', Georgia, serif",
    min: 100,
    max: 900,
    css: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,100..900&display=swap",
  },
  "jetbrains-mono": {
    family: "'JetBrains Mono', ui-monospace, monospace",
    min: 100,
    max: 800,
    css: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@100..800&display=swap",
  },
};

const EASE_IN_OUT = "cubic-bezier(0.45, 0, 0.55, 1)";
const EASE_SMOOTH_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function usePrefersReducedMotion() {
  const ref = useRef(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    ref.current = mq.matches;
    const on = (e: MediaQueryListEvent) => (ref.current = e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return ref;
}

export function WeightWaveText({
  text = "Weight in motion",
  font = "roboto-flex",
  mode = "wave",
  minWeight = 200,
  maxWeight = 900,
  duration = 900,
  stagger = 40,
  pause = 900,
  direction = "ltr",
  radius = 3,
  stable = false,
  size = 64,
  className,
  style,
  onPointerEnter,
  onPointerLeave,
  onPointerMove,
  ...rest
}: WeightWaveTextProps) {
  const spec = FONTS[font] ?? FONTS["roboto-flex"];
  const lo = clamp(Math.min(minWeight, maxWeight), spec.min, spec.max);
  const hi = clamp(Math.max(minWeight, maxWeight), spec.min, spec.max);

  const rootRef = useRef<HTMLSpanElement>(null);
  const letterRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const reduced = usePrefersReducedMotion();

  // Words stay unbroken; letters carry a running index across the whole string.
  const words = useMemo(() => {
    let i = 0;
    return text.split(/(\s+)/).map((chunk) =>
      /^\s+$/.test(chunk)
        ? { space: true as const, chunk }
        : { space: false as const, letters: Array.from(chunk).map((ch) => ({ ch, i: i++ })) },
    );
  }, [text]);
  const count = useMemo(() => words.reduce((n, w) => n + (w.space ? 0 : w.letters.length), 0), [words]);

  // Order in which a letter is reached, 0-based. `center` gives both halves the same step.
  const order = useCallback(
    (i: number) => {
      if (direction === "rtl") return count - 1 - i;
      if (direction === "center") return Math.abs(i - (count - 1) / 2);
      return i;
    },
    [direction, count],
  );
  const steps = direction === "center" ? Math.ceil((count - 1) / 2) : count - 1;

  // ── wave: one Web Animation per letter, offsets computed so every letter shares one cycle
  useEffect(() => {
    if (mode !== "wave") return;
    const els = letterRefs.current.slice(0, count);
    if (reduced.current) {
      els.forEach((el) => el && (el.style.fontWeight = String(Math.round((lo + hi) / 2))));
      return;
    }
    const cycle = duration + steps * stagger + pause;
    const anims = els.map((el, i) => {
      if (!el) return null;
      el.style.fontWeight = String(lo);
      const start = (order(i) * stagger) / cycle;
      const peak = start + duration / 2 / cycle;
      const end = start + duration / cycle;
      return el.animate(
        [
          { fontWeight: lo, offset: 0 },
          { fontWeight: lo, offset: start, easing: EASE_IN_OUT },
          { fontWeight: hi, offset: peak, easing: EASE_IN_OUT },
          { fontWeight: lo, offset: Math.min(end, 1) },
          { fontWeight: lo, offset: 1 },
        ],
        { duration: cycle, iterations: Infinity },
      );
    });
    return () => anims.forEach((a) => a?.cancel());
  }, [mode, count, lo, hi, duration, stagger, pause, steps, order, reduced]);

  // ── hover: per-letter transitions; the sweep reverses on the way out
  const sweep = useCallback(
    (on: boolean) => {
      letterRefs.current.slice(0, count).forEach((el, i) => {
        if (!el) return;
        const step = on ? order(i) : steps - order(i);
        el.style.transition = reduced.current
          ? "none"
          : `font-weight ${duration}ms ${EASE_SMOOTH_OUT} ${Math.round(step * stagger)}ms`;
        el.style.fontWeight = String(on ? hi : lo);
      });
    },
    [count, order, steps, stagger, duration, hi, lo, reduced],
  );

  // ── cursor: weight follows pointer distance, eased toward its target every frame
  const targets = useRef<number[]>([]);
  const current = useRef<number[]>([]);
  const centers = useRef<number[]>([]);
  const raf = useRef(0);
  const letterWidth = useRef(1);

  const measure = useCallback(() => {
    const els = letterRefs.current.slice(0, count);
    centers.current = els.map((el) => {
      if (!el) return 0;
      const r = el.getBoundingClientRect();
      return r.left + r.width / 2;
    });
    const root = rootRef.current?.getBoundingClientRect();
    letterWidth.current = root && count ? root.width / count : 1;
  }, [count]);

  const tick = useCallback(() => {
    let moving = false;
    letterRefs.current.slice(0, count).forEach((el, i) => {
      if (!el) return;
      const t = targets.current[i] ?? lo;
      const c = current.current[i] ?? lo;
      const next = reduced.current ? t : c + (t - c) * 0.16;
      if (Math.abs(next - t) > 0.5) moving = true;
      current.current[i] = next;
      el.style.fontWeight = String(Math.round(next));
    });
    raf.current = moving ? requestAnimationFrame(tick) : 0;
  }, [count, lo, reduced]);

  const kick = useCallback(() => {
    if (!raf.current) raf.current = requestAnimationFrame(tick);
  }, [tick]);

  // Reset whenever the mode or the weights change, so no inline weight leaks between modes.
  useEffect(() => {
    if (mode === "wave") return;
    letterRefs.current.slice(0, count).forEach((el, i) => {
      if (!el) return;
      el.style.transition = "";
      el.style.fontWeight = String(lo);
      current.current[i] = lo;
      targets.current[i] = lo;
    });
    return () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
    };
  }, [mode, count, lo]);

  const handleEnter = (e: PointerEvent<HTMLSpanElement>) => {
    onPointerEnter?.(e);
    if (mode === "hover") sweep(true);
    if (mode === "cursor") measure();
  };
  const handleMove = (e: PointerEvent<HTMLSpanElement>) => {
    onPointerMove?.(e);
    if (mode !== "cursor") return;
    if (!centers.current.length) measure();
    // Letter centres are cached on enter, so widths changing under the pointer don't feed back.
    const reach = Math.max(0.5, radius) * letterWidth.current;
    centers.current.forEach((cx, i) => {
      const d = Math.abs(e.clientX - cx) / reach;
      const k = d >= 1 ? 0 : Math.cos((d * Math.PI) / 2) ** 2;
      targets.current[i] = lo + (hi - lo) * k;
    });
    kick();
  };
  const handleLeave = (e: PointerEvent<HTMLSpanElement>) => {
    onPointerLeave?.(e);
    if (mode === "hover") sweep(false);
    if (mode === "cursor") {
      targets.current = targets.current.map(() => lo);
      kick();
    }
  };

  let slot = 0;
  return (
    <span
      ref={rootRef}
      role="text"
      aria-label={text}
      className={cn("inline-block select-none", className)}
      style={{
        fontFamily: spec.family,
        fontSize: typeof size === "number" ? `${size}px` : size,
        fontWeight: lo,
        lineHeight: 1.1,
        letterSpacing: font === "jetbrains-mono" ? "-0.02em" : "-0.01em",
        fontOpticalSizing: "auto",
        ...style,
      }}
      onPointerEnter={handleEnter}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      {...rest}
    >
      <style>{`@import url('${spec.css}');`}</style>
      {words.map((w, wi) =>
        w.space ? (
          <span key={wi} aria-hidden style={{ whiteSpace: "pre" }}>
            {w.chunk}
          </span>
        ) : (
          <span key={wi} aria-hidden style={{ display: "inline-block", whiteSpace: "nowrap" }}>
            {w.letters.map(({ ch, i }) => {
              const index = slot++;
              const letter = (
                <span
                  ref={(el) => {
                    letterRefs.current[index] = el;
                  }}
                  style={{ display: "inline-block", willChange: "font-weight" } as CSSProperties}
                >
                  {ch}
                </span>
              );
              if (!stable) return <span key={i}>{letter}</span>;
              // Ghost at peak weight sizes the cell; the live glyph is centred over it.
              return (
                <span key={i} style={{ display: "inline-grid", justifyItems: "center" }}>
                  <span style={{ gridArea: "1 / 1", visibility: "hidden", fontWeight: hi }}>{ch}</span>
                  <span style={{ gridArea: "1 / 1" }}>{letter}</span>
                </span>
              );
            })}
          </span>
        ),
      )}
    </span>
  );
}

export default WeightWaveText;
