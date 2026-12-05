"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "../../lib/utils";
import { alpha, raised, SHADOW_PRESSED, SPRING_CONTROL, well, EASE_OUT } from "../dj-controller/material";
import { click } from "../dj-controller/controls/click";
import { sampleSketches } from "./sketches";
import type { Fills, Sketch, SketchFills } from "./types";

// A colouring tablet. The screen shows a line-art sketch; pick a colour on the rail and tap any
// area to flood it, the colour spreading out from where you tapped. The rail is the hardware: the
// top key holds the colour (tap it for the palette), then the eraser, then undo; the square key at
// the bottom goes to the next sketch, or clears this one if you hold it.
//
// Sketches are data (see types.ts): closed regions painted back to front, plus ink-only lines.
// Bring your own with sketchFromSvg().

const PAPER = "#f3efe6";
const INK = "#1f1c19";
const HOLD_MS = 650;

export const DEFAULT_SKETCH_COLORS = [
  "#e5484d", // red
  "#f76b15", // orange
  "#ffc53d", // yellow
  "#46a758", // green
  "#7ce2fe", // sky
  "#3e63dd", // blue
  "#8e4ec6", // violet
  "#d6409f", // pink
  "#a18072", // brown
  "#1f1c19", // ink
];

export interface SketchTabletProps {
  /** Line-art drawings to colour, in order. Defaults to three samples. */
  sketches?: Sketch[];
  /** Palette swatches. */
  colors?: string[];
  /** Fills per sketch (controlled). Pair with onFillsChange. */
  fills?: SketchFills;
  /** Starting fills per sketch (uncontrolled). */
  defaultFills?: SketchFills;
  /** Called with every sketch's fills whenever one changes. */
  onFillsChange?: (fills: SketchFills) => void;
  /** Soft detent clicks on the keys. */
  sound?: boolean;
  className?: string;
  style?: CSSProperties;
}

interface Ripple {
  key: number;
  region: string;
  from: string;
  to: string;
  x: number;
  y: number;
}

export function SketchTablet({
  sketches = sampleSketches,
  colors = DEFAULT_SKETCH_COLORS,
  fills: controlled,
  defaultFills,
  onFillsChange,
  sound = false,
  className,
  style,
}: SketchTabletProps) {
  const uid = useId().replace(/:/g, "");
  const still = useReducedMotion() ?? false;

  const [index, setIndex] = useState(0);
  const sketch = sketches[Math.min(index, sketches.length - 1)];
  const [inner, setInner] = useState<SketchFills>(defaultFills ?? {});
  const all = controlled ?? inner;
  const current: Fills = (sketch && all[sketch.name]) || {};

  const [color, setColor] = useState(colors[0] ?? "#e5484d");
  const [erasing, setErasing] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [history, setHistory] = useState<Record<string, Fills[]>>({});
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const rippleKey = useRef(0);

  const svgRef = useRef<SVGSVGElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const tick = useCallback(() => {
    if (sound) click();
  }, [sound]);

  const commit = useCallback(
    (next: Fills, record = true) => {
      if (!sketch) return;
      if (record) setHistory((h) => ({ ...h, [sketch.name]: [...(h[sketch.name] ?? []).slice(-49), current] }));
      const nextAll = { ...all, [sketch.name]: next };
      if (controlled === undefined) setInner(nextAll);
      onFillsChange?.(nextAll);
    },
    [all, controlled, current, onFillsChange, sketch]
  );

  // ── Filling ──
  const fill = (regionId: string, x: number, y: number) => {
    const target = erasing ? undefined : color;
    const before = current[regionId];
    if (before === target) return;
    const next = { ...current };
    if (target) next[regionId] = target;
    else delete next[regionId];
    commit(next);
    if (!still) {
      rippleKey.current += 1;
      setRipples((r) => [...r, { key: rippleKey.current, region: regionId, from: before ?? PAPER, to: target ?? PAPER, x, y }]);
    }
  };

  const toSvgPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return { x: 0, y: 0 };
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  const onRegionDown = (e: PointerEvent<SVGPathElement>, id: string) => {
    if (e.button !== 0) return;
    setPaletteOpen(false);
    const { x, y } = toSvgPoint(e.clientX, e.clientY);
    fill(id, x, y);
  };

  const onRegionKey = (e: KeyboardEvent<SVGPathElement>, id: string) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    const box = e.currentTarget.getBBox();
    fill(id, box.x + box.width / 2, box.y + box.height / 2);
  };

  // Ripples are only decoration; the fill is already committed. Drop stale ones when the sketch changes.
  useEffect(() => setRipples([]), [sketch?.name]);

  // ── Rail actions ──
  const undo = () => {
    if (!sketch) return;
    const stack = history[sketch.name] ?? [];
    if (!stack.length) return;
    tick();
    setHistory((h) => ({ ...h, [sketch.name]: stack.slice(0, -1) }));
    commit(stack[stack.length - 1], false);
    setRipples([]);
  };

  const clear = () => {
    if (!Object.keys(current).length) return;
    commit({});
    setRipples([]);
  };

  const nextSketch = () => {
    if (sketches.length > 1) setIndex((i) => (i + 1) % sketches.length);
    else clear();
  };

  // Square key: tap for next sketch, hold to clear.
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const [holding, setHolding] = useState(false);
  const squareDown = () => {
    tick();
    held.current = false;
    setHolding(true);
    holdTimer.current = setTimeout(() => {
      held.current = true;
      setHolding(false);
      clear();
      tick();
    }, HOLD_MS);
  };
  const squareUp = (cancelled = false) => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
    setHolding(false);
    if (!held.current && !cancelled) nextSketch();
    held.current = true;
  };
  useEffect(() => () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
  }, []);

  // Close the palette on outside press or Escape.
  useEffect(() => {
    if (!paletteOpen) return;
    const onDown = (e: globalThis.PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setPaletteOpen(false);
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setPaletteOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [paletteOpen]);

  if (!sketch) return null;
  const [, , vw, vh] = sketch.viewBox.split(/[\s,]+/).map(Number);
  const reach = Math.hypot(vw || 440, vh || 200);
  const canUndo = (history[sketch.name]?.length ?? 0) > 0;
  const many = sketches.length > 1;

  return (
    <div
      ref={rootRef}
      className={cn("relative w-full select-none", className)}
      style={{ containerType: "inline-size", ...style }}
    >
      <div
        className="relative w-full"
        style={{
          ...raised,
          // Proportioned so the screen comes out at the sketches' 2.2:1.
          aspectRatio: "2.27 / 1",
          borderRadius: "max(2.4cqw, 14px)",
          minHeight: 168,
        }}
      >
        {/* Rail */}
        <div
          className="absolute flex flex-col items-center justify-between"
          style={{ left: 0, top: 0, bottom: 0, width: "max(10.9cqw, 48px)", padding: "max(4.4cqw, 14px) 0 max(3.4cqw, 12px)" }}
        >
          <div className="flex flex-col items-center" style={{ gap: "max(1.6cqw, 6px)" }}>
            <RoundKey label="Colour" pressed={paletteOpen} onPress={() => { tick(); setErasing(false); setPaletteOpen((o) => !o); }}>
              <span
                className="block rounded-full"
                style={{
                  width: "46%",
                  height: "46%",
                  background: color,
                  opacity: erasing ? 0.35 : 1,
                  boxShadow: erasing ? "none" : `0 0 0 1px rgba(0,0,0,0.5), 0 0 10px ${alpha(color, 0.55)}`,
                  transition: "opacity 150ms, box-shadow 150ms",
                }}
              />
            </RoundKey>
            <RoundKey label="Eraser" pressed={erasing} onPress={() => { tick(); setPaletteOpen(false); setErasing((v) => !v); }}>
              <EraserIcon lit={erasing} />
            </RoundKey>
            <RoundKey label="Undo" disabled={!canUndo} onPress={() => { setPaletteOpen(false); undo(); }}>
              <UndoIcon lit={canUndo} />
            </RoundKey>
          </div>

          <SquareKey
            label={many ? "Next sketch, hold to clear" : "Hold to clear"}
            holding={holding}
            onDown={squareDown}
            onUp={squareUp}
          >
            {many ? <NextIcon /> : <ClearIcon />}
          </SquareKey>
        </div>

        {/* Screen */}
        <div
          className="absolute overflow-hidden"
          style={{
            ...well,
            left: "max(10.9cqw, 48px)",
            top: "max(1.8cqw, 8px)",
            right: "max(1.8cqw, 8px)",
            bottom: "max(1.8cqw, 8px)",
            borderRadius: "max(1.3cqw, 8px)",
            padding: "max(0.5cqw, 3px)",
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.svg
              key={sketch.name}
              ref={svgRef}
              viewBox={sketch.viewBox}
              preserveAspectRatio="xMidYMid slice"
              role="group"
              aria-label={`Colouring sketch: ${sketch.name}`}
              className="block h-full w-full"
              style={{ background: PAPER, borderRadius: "max(1cqw, 6px)", touchAction: "manipulation", cursor: erasing ? "cell" : "crosshair" }}
              initial={still ? false : { opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={still ? undefined : { opacity: 0, scale: 0.985 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
            >
              {sketch.regions.map((r, i) => {
                const own = ripples.filter((p) => p.region === r.id);
                const clipId = `${uid}-${sketch.name}-${i}`;
                return (
                  <Fragment key={r.id}>
                    <path
                      d={r.d}
                      fill={current[r.id] ?? PAPER}
                      stroke={INK}
                      strokeWidth={1.6}
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                      role="button"
                      tabIndex={0}
                      aria-label={`${r.label ?? `Area ${i + 1}`}${current[r.id] ? ", coloured" : ""}`}
                      className="outline-none [&:focus-visible]:[stroke-width:3px]"
                      style={{ transition: own.length ? "none" : "fill 120ms" }}
                      onPointerDown={(e) => onRegionDown(e, r.id)}
                      onKeyDown={(e) => onRegionKey(e, r.id)}
                    />
                    {own.length > 0 && (
                      <>
                        <clipPath id={clipId}>
                          <path d={r.d} />
                        </clipPath>
                        <g clipPath={`url(#${clipId})`} pointerEvents="none">
                          {own.map((p, n) => (
                            <Fragment key={p.key}>
                              {n === 0 && <rect x={-reach} y={-reach} width={reach * 3} height={reach * 3} fill={p.from} />}
                              <motion.circle
                                cx={p.x}
                                cy={p.y}
                                fill={p.to}
                                initial={{ r: 0 }}
                                animate={{ r: reach }}
                                transition={{ duration: 0.55, ease: [0.22, 0.8, 0.3, 1] }}
                                onAnimationComplete={() => setRipples((all) => all.filter((q) => q.key !== p.key))}
                              />
                            </Fragment>
                          ))}
                        </g>
                        <path d={r.d} fill="none" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" vectorEffect="non-scaling-stroke" pointerEvents="none" />
                      </>
                    )}
                  </Fragment>
                );
              })}
              {sketch.lines?.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill="none"
                  stroke={INK}
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  pointerEvents="none"
                />
              ))}
            </motion.svg>
          </AnimatePresence>

          {many && (
            <div
              aria-hidden
              className="pointer-events-none absolute flex"
              style={{ right: "max(1.4cqw, 8px)", bottom: "max(1.2cqw, 7px)", gap: "max(0.5cqw, 4px)" }}
            >
              {sketches.map((s, i) => (
                <span
                  key={s.name}
                  className="block rounded-full"
                  style={{ width: "max(0.6cqw, 5px)", height: "max(0.6cqw, 5px)", background: i === index ? INK : "rgba(31,28,25,0.22)", transition: "background 200ms" }}
                />
              ))}
            </div>
          )}
        </div>

        {/* Palette tray, sliding out from the colour key over the screen edge */}
        <AnimatePresence>
          {paletteOpen && (
            <motion.div
              role="listbox"
              aria-label="Colours"
              className="absolute z-10 flex flex-wrap items-center"
              style={{
                ...raised,
                left: "max(9.6cqw, 44px)",
                top: "max(4.2cqw, 13px)",
                maxWidth: "min(70cqw, calc(100% - 60px))",
                gap: "max(0.9cqw, 6px)",
                padding: "max(1cqw, 7px)",
                borderRadius: "max(1.4cqw, 10px)",
                transformOrigin: "left center",
              }}
              initial={still ? { opacity: 0 } : { opacity: 0, scaleX: 0.6, x: -8 }}
              animate={{ opacity: 1, scaleX: 1, x: 0 }}
              exit={still ? { opacity: 0 } : { opacity: 0, scaleX: 0.7, x: -6 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
            >
              {colors.map((c) => {
                const on = c === color && !erasing;
                return (
                  <motion.button
                    key={c}
                    type="button"
                    role="option"
                    aria-selected={on}
                    aria-label={c}
                    className="relative shrink-0 rounded-full outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-white/50"
                    style={{
                      width: "max(3.2cqw, 24px)",
                      height: "max(3.2cqw, 24px)",
                      background: c,
                      boxShadow: on
                        ? `0 0 0 2px #151516, 0 0 0 3.5px ${alpha(c, 0.9)}, 0 0 12px ${alpha(c, 0.5)}`
                        : "inset 0 1px 0 rgba(255,255,255,0.25), inset 0 -1px 2px rgba(0,0,0,0.35), 0 1px 2px rgba(0,0,0,0.5)",
                    }}
                    whileTap={{ scale: 0.9 }}
                    transition={SPRING_CONTROL}
                    onClick={() => {
                      tick();
                      setColor(c);
                      setErasing(false);
                      setPaletteOpen(false);
                    }}
                  />
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ── Keys ──

const KEY_SIZE = "max(4.1cqw, 28px)";
const KEY_FOCUS = "outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-white/40";

function RoundKey({ label, pressed, disabled, onPress, children }: { label: string; pressed?: boolean; disabled?: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      className={cn("flex shrink-0 items-center justify-center rounded-full disabled:cursor-default", KEY_FOCUS)}
      style={{
        ...raised,
        width: KEY_SIZE,
        height: KEY_SIZE,
        boxShadow: pressed ? SHADOW_PRESSED : raised.boxShadow,
        borderColor: pressed ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.08)",
        transition: "border-color 150ms",
      }}
      whileTap={disabled ? undefined : { scale: 0.94, boxShadow: SHADOW_PRESSED }}
      transition={SPRING_CONTROL}
      onClick={onPress}
    >
      {children}
    </motion.button>
  );
}

function SquareKey({ label, holding, onDown, onUp, children }: { label: string; holding: boolean; onDown: () => void; onUp: (cancelled?: boolean) => void; children: ReactNode }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      className={cn("relative flex shrink-0 items-center justify-center overflow-hidden", KEY_FOCUS)}
      style={{ ...raised, width: KEY_SIZE, height: "max(3.4cqw, 26px)", borderRadius: "max(0.9cqw, 7px)" }}
      whileTap={{ scale: 0.95, boxShadow: SHADOW_PRESSED }}
      transition={SPRING_CONTROL}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        onDown();
      }}
      onPointerUp={() => onUp()}
      onPointerCancel={() => onUp(true)}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
          e.preventDefault();
          onDown();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === "Enter" || e.key === " ") onUp();
      }}
    >
      {/* Hold-to-clear fill */}
      <span
        aria-hidden
        className="absolute inset-y-0 left-0"
        style={{
          width: holding ? "100%" : "0%",
          background: "rgba(229,72,77,0.28)",
          transition: holding ? `width ${HOLD_MS}ms linear` : "width 150ms",
        }}
      />
      <span className="relative flex">{children}</span>
    </motion.button>
  );
}

// ── Icons ──

const ICON = { width: "max(1.7cqw, 13px)", height: "max(1.7cqw, 13px)" } as const;
const stroke = (lit = false) => ({ fill: "none", stroke: lit ? "#f2f2f2" : "rgb(140,140,140)", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const });

function EraserIcon({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 16 16" style={ICON} aria-hidden>
      <path d="M9.5 2.8 13.2 6.5 7 12.7H3.8L2.6 11.5a1 1 0 0 1 0-1.4z" {...stroke(lit)} />
      <path d="M6 6.3 9.7 10M7 12.7h6.4" {...stroke(lit)} />
    </svg>
  );
}

function UndoIcon({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 16 16" style={{ ...ICON, opacity: lit ? 1 : 0.45 }} aria-hidden>
      <path d="M5.5 3.5 2.5 6.5l3 3" {...stroke(lit)} />
      <path d="M2.8 6.5h6.7a3.5 3.5 0 0 1 0 7H7" {...stroke(lit)} />
    </svg>
  );
}

function NextIcon() {
  return (
    <svg viewBox="0 0 16 16" style={ICON} aria-hidden>
      <path d="M3 8h9.5M9 4.5 12.5 8 9 11.5" {...stroke(false)} />
    </svg>
  );
}

function ClearIcon() {
  return (
    <svg viewBox="0 0 16 16" style={ICON} aria-hidden>
      <path d="M4 4l8 8M12 4l-8 8" {...stroke(false)} />
    </svg>
  );
}
