"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Swatch, type LegendItem } from "./ChartCard";
import { MOVE } from "./motion";

// A small raised pill that follows the active point (transitions.dev "tooltip"): it appears after
// a short intent delay with a fade and a 0.98 → 1 scale, hides at once, and while it is showing it
// glides from point to point instead of popping. When it is hidden its position snaps, so only the
// appear plays. Values that change as it travels cross-fade digit by digit ("number subtle
// change"). Reduced motion keeps only the fade.

export interface TooltipRow {
  label: ReactNode;
  value: ReactNode;
  tone: number;
  mark?: LegendItem["mark"];
  fill?: string;
}

export interface ChartTooltipProps {
  open: boolean;
  /** Anchor in the plot's pixel space. */
  x: number;
  y: number;
  /** Plot width, to keep the pill inside. */
  bound: number;
  title?: ReactNode;
  rows: TooltipRow[];
}

const IN = "150ms ease-out 80ms";
const OUT = "50ms ease-out";

export function ChartTooltip({ open, x, y, bound, title, rows }: ChartTooltipProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(140);
  // Was it already showing on the previous render? Only then does a move glide.
  const wasOpen = useRef(false);
  const gliding = open && wasOpen.current;
  useLayoutEffect(() => {
    if (ref.current) setW(ref.current.offsetWidth);
    wasOpen.current = open;
  });
  const left = Math.min(Math.max(x - w / 2, 4), Math.max(4, bound - w - 4));
  const move = gliding ? `left ${MOVE}, top ${MOVE}` : "left 0s, top 0s";

  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none absolute z-10 min-w-[128px] origin-bottom rounded-lg border border-white/[0.08] bg-[linear-gradient(180deg,#1b1b1d_0%,#151516_100%)] px-2.5 py-2 text-xs shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),inset_0_-1px_0_0_rgba(0,0,0,0.5),0_14px_30px_-10px_rgba(0,0,0,0.5),0_1px_4px_-1px_rgba(0,0,0,0.35)] motion-reduce:!scale-100 motion-reduce:![transition:opacity_150ms_ease-out]"
      style={{
        left,
        top: y,
        opacity: open ? 1 : 0,
        scale: open ? "1" : "0.98",
        transform: "translateY(calc(-100% - 10px))",
        transition: open ? `opacity ${IN}, scale ${IN}, ${move}` : `opacity ${OUT}, scale ${OUT}, ${move}`,
      }}
    >
      {title != null && <div className="mb-1.5 whitespace-nowrap text-[11px] text-neutral-500">{title}</div>}
      <div className="flex flex-col gap-1">
        {rows.map((row, i) => (
          <div key={i} className="flex items-center gap-2 whitespace-nowrap">
            <Swatch tone={row.tone} mark={row.mark} fill={row.fill} />
            <span className="text-neutral-400">{row.label}</span>
            <span className="ml-auto pl-4 font-medium tabular-nums text-neutral-100">
              {typeof row.value === "string" || typeof row.value === "number" ? (
                <SubtleNumber value={String(row.value)} animate={gliding} />
              ) : (
                row.value
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * transitions.dev "number subtle change": only the characters that changed cross-fade in place,
 * shifting up when the number rose and down when it fell. Unchanged characters stay plain text.
 */
export function SubtleNumber({ value, animate = true }: { value: string; animate?: boolean }) {
  const prev = useRef(value);
  const [state, setState] = useState({ from: value, to: value, dir: 1, n: 0 });
  useLayoutEffect(() => {
    if (prev.current === value) return;
    const a = parseFloat(prev.current.replace(/[^\d.-]/g, ""));
    const b = parseFloat(value.replace(/[^\d.-]/g, ""));
    setState((s) => ({ from: prev.current, to: value, dir: b < a ? -1 : 1, n: s.n + 1 }));
    prev.current = value;
  }, [value]);

  const { from, to, dir, n } = state;
  if (!animate || n === 0 || from.length !== to.length) return <>{value}</>;
  return (
    <span className="inline-flex" style={{ ["--subtle-dir" as string]: dir }}>
      <style>{SUBTLE_CSS}</style>
      {to.split("").map((ch, i) =>
        ch === from[i] ? (
          <span key={i}>{ch}</span>
        ) : (
          <span key={`${i}-${n}`} className="relative inline-block">
            <span aria-hidden className="v-subtle-old absolute inset-0 text-center">
              {from[i]}
            </span>
            <span className="v-subtle-new inline-block">{ch}</span>
          </span>
        )
      )}
    </span>
  );
}

const SUBTLE_CSS = `
.v-subtle-new{animation:v-subtle-in 455ms cubic-bezier(0.22,1,0.36,1) both}
.v-subtle-old{animation:v-subtle-out 455ms cubic-bezier(0.22,1,0.36,1) both}
@keyframes v-subtle-in{from{transform:translateY(calc(0.14em*var(--subtle-dir,1)));opacity:0;filter:blur(0.042em)}}
@keyframes v-subtle-out{to{transform:translateY(calc(-0.14em*var(--subtle-dir,1)));opacity:0;filter:blur(0.042em)}}
@media (prefers-reduced-motion:reduce){.v-subtle-new,.v-subtle-old{animation:none}.v-subtle-old{display:none}}
`;

export default ChartTooltip;
