"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { cn } from "../lib/utils";

// A word or line with an iPhone-style text selection: a tinted box behind the glyphs, a lollipop
// handle at each end, and a callout menu above. Nothing else: no card, no surrounding copy. The type
// shrinks to fit its container, so long lines stay on one line. Two ways in:
//   animate — on open, the start handle pops in, the selection sweeps left to right across the
//             line, and sparkles burst at the end. You can still reselect with the pointer after.
//   cursor  — nothing selected until you drag across the text. The selection snaps to letter
//             boundaries like iOS, double-click takes a word, the handles drag, and Copy works.
// Motion follows transitions.dev: a 12px / 3px-blur rise as it opens, bounce (0.34, 1.36, 0.64, 1) for the handles and sparkles, 150ms tooltip-style menu.

export type SelectionTextMode = "animate" | "cursor";
export type SelectionTextColor = "pink" | "blue" | "green" | "yellow" | "purple" | "orange" | "red" | "teal";
export type SelectionTextTheme = "light" | "dark";
export type SelectionTextLength = "short" | "long" | "very-long";

/** Sample text for each length preset; `text` overrides it. */
export const SELECTION_TEXT_SAMPLES: Record<SelectionTextLength, string> = {
  short: "clarity.",
  long: "Action creates clarity.",
  "very-long": "Action creates clarity, not overthinking or waiting.",
};

export const SELECTION_COLORS: Record<SelectionTextColor, string> = {
  pink: "#e46fa8",
  blue: "#0a84ff",
  green: "#30c75a",
  yellow: "#f5b800",
  purple: "#a35cf0",
  orange: "#ff8a00",
  red: "#ff453a",
  teal: "#22b5c9",
};

export interface SelectionTextProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Which sample to show: a single word, a short line or a long line. */
  length?: SelectionTextLength;
  /** Your own text; overrides `length`. */
  text?: string;
  /** `animate` sweeps a selection across on open; `cursor` waits for you to select. */
  mode?: SelectionTextMode;
  /** A preset name or any CSS colour. */
  color?: SelectionTextColor | (string & {});
  /** Type size in px; everything else scales with it. Shrinks if the line would not fit. */
  size?: number;
  /** Length of the sweep, in ms (animate). */
  duration?: number;
  /** Wait before the sweep starts, in ms (animate). */
  delay?: number;
  /** Deselect and sweep again every few seconds (animate). */
  loop?: boolean;
  /** Show the Copy / Select All callout over a finished selection. */
  showMenu?: boolean;
  /** Sparkles at the end of the selection. */
  showSparkles?: boolean;
  /** Ink colour: `dark` for dark backgrounds (light text), `light` for light ones. */
  theme?: SelectionTextTheme;
  /** Called with the selected text whenever a selection settles ("" when cleared). */
  onSelectionChange?: (selected: string) => void;
}

type Sel = { a: number; b: number };
type Trans = "none" | "snap" | "sweep";

const EASE_SWEEP = "cubic-bezier(0.65, 0, 0.35, 1)";
const EASE_SNAP = "cubic-bezier(0.22, 1, 0.36, 1)";

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Cal+Sans&family=Inter+Tight:wght@500&display=swap');

.st-root {
  --st-ink: #1c1c1c;
  --st-menu: #1f1f21;
  --st-menu-ink: #fff;
  position: relative;
  display: inline-block;
  font-family: 'Inter Tight', ui-sans-serif, system-ui, sans-serif;
  font-size: var(--st-s);
  color: var(--st-ink);
  -webkit-tap-highlight-color: transparent;
}
.st-root[data-theme="dark"] {
  --st-ink: #f1f1f1;
  --st-menu: #f2f2f4;
  --st-menu-ink: #111;
}
/* The line rises in as it opens */
.st-rise {
  opacity: 0; transform: translateY(12px); filter: blur(3px);
  transition: opacity 500ms ease-in-out, transform 500ms ease-in-out, filter 500ms ease-in-out;
}
.st-root[data-open="true"] .st-rise { opacity: 1; transform: none; filter: blur(0); }

/* The selectable line */
.st-line {
  position: relative;
  padding: 0.06em 0.12em;
  cursor: text;
  touch-action: none;
  user-select: none; -webkit-user-select: none;
}
.st-text {
  position: relative; z-index: 1;
  display: block;
  font-family: 'Cal Sans', 'Inter Tight', ui-sans-serif, system-ui, sans-serif;
  font-weight: 400; letter-spacing: -0.02em; line-height: 1.12; white-space: pre;
}
.st-text span { display: inline-block; white-space: pre; }

.st-hl {
  position: absolute; z-index: 0;
  background: color-mix(in srgb, var(--st-c) 28%, transparent);
  opacity: 0;
  transition: opacity 150ms ease-out;
  pointer-events: none;
}
.st-hl[data-on="true"] { opacity: 1; }

.st-handle {
  position: absolute; z-index: 2;
  width: 0.034em; min-width: 2px;
  margin-left: -0.017em;
  background: var(--st-c);
  border-radius: 1px;
  transform: scale(0); opacity: 0;
  transition: transform 150ms ease-in, opacity 150ms ease-in;
  cursor: ew-resize;
}
.st-handle[data-on="true"] {
  transform: scale(1); opacity: 1;
  transition: transform 500ms cubic-bezier(0.34, 1.36, 0.64, 1), opacity 200ms ease-out;
}
.st-handle[data-end="false"] { transform-origin: 50% 100%; }
.st-handle[data-end="true"] { transform-origin: 50% 0%; }
.st-handle::before {
  /* Generous hit area for dragging */
  content: ""; position: absolute; inset: -0.06em -0.12em;
}
.st-knob {
  position: absolute; left: 50%;
  width: 0.13em; height: 0.13em; margin-left: -0.065em;
  border-radius: 50%;
  background: var(--st-c);
}
.st-handle[data-end="false"] .st-knob { bottom: -0.065em; }
.st-handle[data-end="true"] .st-knob { top: -0.065em; }

/* iOS callout */
.st-menu {
  position: absolute; z-index: 3;
  transform: translate(-50%, calc(-100% - 0.12em)) scale(0.98);
  transform-origin: 50% 100%;
  display: flex; align-items: stretch;
  background: var(--st-menu); color: var(--st-menu-ink);
  border-radius: 0.1em;
  font-size: 0.15em; font-weight: 500; letter-spacing: -0.01em;
  box-shadow: 0 8px 24px -8px rgba(0,0,0,.45);
  opacity: 0; pointer-events: none;
  transition: opacity 80ms ease-out, transform 80ms ease-out;
  white-space: nowrap;
}
.st-menu[data-on="true"] {
  opacity: 1; pointer-events: auto;
  transform: translate(-50%, calc(-100% - 0.12em)) scale(1);
  transition: opacity 150ms ease-out, transform 150ms ease-out;
}
.st-menu::after {
  content: ""; position: absolute; left: 50%; bottom: -0.4em; margin-left: -0.45em;
  border: 0.45em solid transparent; border-top-color: var(--st-menu); border-bottom: 0;
}
.st-menu button {
  all: unset; cursor: pointer;
  padding: 0.55em 0.9em;
}
.st-menu button + button { box-shadow: inset 1px 0 0 color-mix(in srgb, var(--st-menu-ink) 20%, transparent); }
.st-menu button:hover { background: color-mix(in srgb, var(--st-menu-ink) 10%, transparent); }
.st-menu button:first-child { border-radius: 0.66em 0 0 0.66em; }
.st-menu button:last-child { border-radius: 0 0.66em 0.66em 0; }
.st-swap { display: inline-block; animation: st-swap 150ms ease-in-out; }
@keyframes st-swap { from { opacity: 0; transform: translateY(4px); filter: blur(2px); } }

/* Sparkles */
.st-spark {
  position: absolute; z-index: 2; pointer-events: none;
  transform: scale(0) rotate(-40deg); opacity: 0;
  transition: transform 150ms ease-in, opacity 150ms ease-in;
}
.st-spark[data-on="true"] {
  transform: scale(1) rotate(0deg); opacity: 1;
  transition: transform 500ms cubic-bezier(0.34, 1.36, 0.64, 1) calc(var(--k) * 80ms), opacity 200ms ease-out calc(var(--k) * 80ms);
}
.st-spark svg { display: block; width: 100%; height: 100%; animation: st-twinkle 2400ms ease-in-out infinite; animation-delay: calc(var(--k) * -700ms); }
@keyframes st-twinkle { 0%, 100% { transform: scale(1) rotate(0deg); } 50% { transform: scale(.82) rotate(12deg); } }

@media (prefers-reduced-motion: reduce) {
  .st-rise, .st-handle, .st-spark, .st-menu, .st-hl { transition-duration: 1ms !important; transition-delay: 0ms !important; }
  .st-spark svg { animation: none !important; }
}
`;

const SPARKS = [
  { size: 0.36, x: 0.02, y: -0.34, k: 0 },
  { size: 0.2, x: 0.3, y: -0.4, k: 1 },
  { size: 0.15, x: 0.24, y: -0.06, k: 2 },
];

function Spark({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff3a6" />
          <stop offset="0.55" stopColor="#ffd23f" />
          <stop offset="1" stopColor="#f2a900" />
        </linearGradient>
      </defs>
      <path
        d="M12 0.8C12.9 7.6 16.4 11.1 23.2 12 16.4 12.9 12.9 16.4 12 23.2 11.1 16.4 7.6 12.9 0.8 12 7.6 11.1 11.1 7.6 12 0.8Z"
        fill={`url(#${id})`}
        stroke="#e7a400"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function SelectionText({
  length = "short",
  text: textProp,
  mode = "animate",
  color = "pink",
  size = 120,
  duration = 900,
  delay = 500,
  loop = false,
  showMenu = true,
  showSparkles = true,
  theme = "dark",
  onSelectionChange,
  className,
  style,
  ...rest
}: SelectionTextProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const charRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const text = textProp || SELECTION_TEXT_SAMPLES[length] || SELECTION_TEXT_SAMPLES.short;
  const chars = useMemo(() => Array.from(text), [text]);
  const n = chars.length;

  // Effective type size: `size`, or smaller when the line would overflow its container.
  const [fit, setFit] = useState(size);
  const [geo, setGeo] = useState<{ xs: number[]; top: number; bottom: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<Sel | null>(null);
  const [trans, setTrans] = useState<Trans>("none");
  const [settled, setSettled] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const lastSel = useRef<Sel>({ a: 0, b: 0 });
  if (sel) lastSel.current = sel;

  const anchor = useRef(0);
  const timers = useRef<number[]>([]);
  const reduced = useRef(false);
  // Stable across server and client render, so hydration matches; colons aren't valid in url(#…).
  const sparkId = `st-g-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  // ── Geometry: every letter boundary, in the line's own (unscaled) pixels
  const measure = useCallback(() => {
    const line = lineRef.current;
    if (!line || !n) return;
    const base = line.getBoundingClientRect();
    const scale = line.offsetWidth ? base.width / line.offsetWidth : 1;
    const rects = charRefs.current.slice(0, n).map((el) => el?.getBoundingClientRect());
    if (rects.some((r) => !r)) return;
    const xs = rects.map((r) => (r!.left - base.left) / scale);
    xs.push((rects[n - 1]!.right - base.left) / scale);
    const top = Math.min(...rects.map((r) => r!.top)) - base.top;
    const bottom = Math.max(...rects.map((r) => r!.bottom)) - base.top;
    setGeo({ xs, top: top / scale, bottom: bottom / scale });
  }, [n]);

  // Fit: the line (plus room for the handles and sparkles) never overflows the parent.
  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    const textEl = textRef.current;
    const parent = root?.parentElement;
    if (!root || !textEl || !parent) return;
    const update = () => {
      const current = parseFloat(getComputedStyle(root).fontSize) || size;
      const natural = (textEl.offsetWidth * size) / current;
      const room = natural + size * 0.75;
      const avail = parent.clientWidth * 0.94;
      const next = avail > 0 ? Math.min(size, Math.floor((size * avail) / room)) : size;
      setFit((f) => (Math.abs(f - next) >= 1 ? next : f));
    };
    update();
    let alive = true;
    document.fonts?.ready.then(() => alive && update());
    const ro = new ResizeObserver(update);
    ro.observe(parent);
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, [size, text]);

  useIsomorphicLayoutEffect(() => {
    measure();
    let alive = true;
    document.fonts?.ready.then(() => alive && measure());
    const ro = new ResizeObserver(() => measure());
    if (lineRef.current) ro.observe(lineRef.current);
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, [measure, fit, text]);

  // ── Open when it scrolls into view
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setOpen(true), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // ── Animate mode: pop the start handle, sweep to the end, sparkle; optionally again and again
  const runIntro = useCallback(() => {
    clearTimers();
    setMenu(false);
    setSettled(false);
    setTrans("none");
    setSel(null);
    if (reduced.current) {
      setSel({ a: 0, b: n });
      setSettled(true);
      return;
    }
    later(() => {
      setTrans("none");
      setSel({ a: 0, b: 0 });
    }, delay);
    later(() => {
      setTrans("sweep");
      setSel({ a: 0, b: n });
    }, delay + 320);
    later(() => setSettled(true), delay + 320 + duration);
    if (loop) later(() => runIntro(), delay + 320 + duration + 2800);
  }, [n, delay, duration, loop]);

  useEffect(() => {
    if (mode !== "animate" || !open || !geo) return;
    runIntro();
    return clearTimers;
    // geo only gates the first run; re-measuring must not restart the sweep.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, open, !!geo, runIntro]);

  // New text: old letter indices mean nothing any more.
  useEffect(() => {
    lastSel.current = { a: 0, b: 0 };
    if (mode === "cursor") {
      setSel(null);
      setMenu(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  useEffect(() => {
    if (mode === "cursor") {
      clearTimers();
      setSel(null);
      setSettled(false);
      setMenu(false);
    }
  }, [mode]);

  const selectedText = sel ? chars.slice(Math.min(sel.a, sel.b), Math.max(sel.a, sel.b)).join("") : "";
  const hasSel = Boolean(sel && sel.a !== sel.b);

  useEffect(() => {
    if (!dragging && (settled || mode === "cursor")) onSelectionChange?.(hasSel ? selectedText.trim() : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging, settled, selectedText]);

  // ── Pointer selection
  const nearest = (clientX: number) => {
    const line = lineRef.current;
    if (!line || !geo) return 0;
    const base = line.getBoundingClientRect();
    const scale = line.offsetWidth ? base.width / line.offsetWidth : 1;
    const x = (clientX - base.left) / scale;
    let best = 0;
    geo.xs.forEach((bx, i) => {
      if (Math.abs(bx - x) < Math.abs(geo.xs[best] - x)) best = i;
    });
    return best;
  };

  const beginDrag = (e: ReactPointerEvent, from: number, to: number) => {
    clearTimers();
    anchor.current = from;
    lineRef.current?.setPointerCapture(e.pointerId);
    setDragging(true);
    setMenu(false);
    setCopied(false);
    setTrans("snap");
    setSel({ a: from, b: to });
    setSettled(true);
  };

  const onLineDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const i = nearest(e.clientX);
    beginDrag(e, i, i);
  };
  const onLineMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setSel({ a: anchor.current, b: nearest(e.clientX) });
  };
  const onLineUp = () => {
    if (!dragging) return;
    setDragging(false);
    setSel((s) => {
      if (!s || s.a === s.b) return null;
      return { a: Math.min(s.a, s.b), b: Math.max(s.a, s.b) };
    });
    setMenu(true);
  };
  const onDoubleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    const i = Math.min(n - 1, nearest(e.clientX));
    const isWord = (c: string) => /\S/.test(c);
    let a = i;
    let b = i;
    while (a > 0 && isWord(chars[a - 1])) a--;
    while (b < n && isWord(chars[b])) b++;
    if (a === b) return;
    setTrans("snap");
    setSel({ a, b });
    setMenu(true);
  };

  const grabHandle = (end: boolean) => (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!sel || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const lo = Math.min(sel.a, sel.b);
    const hi = Math.max(sel.a, sel.b);
    beginDrag(e, end ? lo : hi, end ? hi : lo);
  };

  // Click away clears, like tapping elsewhere on iOS.
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (rootRef.current?.contains(e.target as Node)) return;
      if (mode === "cursor" || !loop) {
        setMenu(false);
        if (mode === "cursor") setSel(null);
      }
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [mode, loop]);

  const copy = () => {
    navigator.clipboard?.writeText(selectedText.trim()).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

  // ── Layout from geometry
  const shown = sel ?? lastSel.current;
  const lo = Math.min(shown.a, shown.b);
  const hi = Math.max(shown.a, shown.b);
  const pad = fit * 0.04;
  const padY = fit * 0.07;
  const x1 = geo ? geo.xs[Math.min(lo, geo.xs.length - 1)] - pad : 0;
  const x2 = geo ? geo.xs[Math.min(hi, geo.xs.length - 1)] + pad : 0;
  const top = geo ? geo.top + fit * 0.1 - padY : 0;
  const height = geo ? geo.bottom - geo.top - fit * 0.1 + padY * 1.4 : 0;
  const knob = fit * 0.13;

  const timing =
    trans === "sweep"
      ? `${duration}ms ${EASE_SWEEP}`
      : trans === "snap"
        ? `90ms ${EASE_SNAP}`
        : "0ms linear";
  const on = Boolean(sel);
  const sparkOn = showSparkles && hasSel && settled && !dragging;
  const c = (SELECTION_COLORS as Record<string, string>)[color] ?? color;

  return (
    <div
      ref={rootRef}
      data-theme={theme}
      data-open={open}
      className={cn("st-root", className)}
      style={{ "--st-s": `${fit}px`, "--st-c": c, ...style } as CSSProperties}
      {...rest}
    >
      <style>{CSS}</style>

      <div
        ref={lineRef}
        className="st-line st-rise"
        onPointerDown={onLineDown}
        onPointerMove={onLineMove}
        onPointerUp={onLineUp}
        onPointerCancel={onLineUp}
        onDoubleClick={onDoubleClick}
        aria-label={text}
        role="textbox"
        aria-readonly
      >
        <div
          className="st-hl"
          data-on={on}
          style={{ left: x1, width: Math.max(0, x2 - x1), top, height, transition: `left ${timing}, width ${timing}, opacity 150ms ease-out` }}
        />
        <span className="st-text" ref={textRef} aria-hidden>
          {chars.map((ch, i) => (
            <span
              key={i}
              ref={(el) => {
                charRefs.current[i] = el;
              }}
            >
              {ch}
            </span>
          ))}
        </span>

        <div
          className="st-handle"
          data-end="false"
          data-on={on}
          onPointerDown={grabHandle(false)}
          style={{
            left: x1,
            top,
            height: height + knob * 0.5,
            transition: `left ${timing}, transform ${on ? "500ms cubic-bezier(0.34, 1.36, 0.64, 1)" : "150ms ease-in"}, opacity ${on ? "200ms ease-out" : "150ms ease-in"}`,
          }}
        >
          <span className="st-knob" />
        </div>
        <div
          className="st-handle"
          data-end="true"
          data-on={on}
          onPointerDown={grabHandle(true)}
          style={
            {
              left: x2,
              top: top - knob * 0.5,
              height: height + knob * 0.5,
              transition: `left ${timing}, transform ${on ? "500ms cubic-bezier(0.34, 1.36, 0.64, 1)" : "150ms ease-in"}, opacity ${on ? "200ms ease-out" : "150ms ease-in"}`,
            } as CSSProperties
          }
        >
          <span className="st-knob" />
        </div>

        {SPARKS.map((s) => (
          <div
            key={s.k}
            className="st-spark"
            data-on={sparkOn}
            style={
              {
                "--k": s.k,
                left: x2 + fit * s.x,
                top: top + fit * s.y,
                width: fit * s.size,
                height: fit * s.size,
              } as CSSProperties
            }
          >
            <Spark id={`${sparkId}-${s.k}`} />
          </div>
        ))}

        {showMenu && (
          <div
            className="st-menu"
            data-on={menu && hasSel && !dragging}
            style={{ left: (x1 + x2) / 2, top: top - knob * 0.6 }}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button type="button" onClick={copy}>
              <span key={copied ? "c" : "p"} className="st-swap">
                {copied ? "Copied" : "Copy"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTrans("snap");
                setSel({ a: 0, b: n });
              }}
            >
              Select All
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default SelectionText;
