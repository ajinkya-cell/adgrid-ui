"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "../lib/utils";
import { CLEAN, CLEAN_FONT, EASE, FOCUS, GLOSS_BG, GLOSS_SHADOW, TRAY_SHADOW } from "./material";
import { GlossSheen } from "./GlossSheen";

// A segmented switcher in the Clean material: a white tray floating on the page, and one glossy
// black key that slides to the chosen option (it is the only thing on the tray that casts a
// shadow). The key measures its target and moves on a spring-like ease, squashing a little along
// the way so the travel reads as weight. Labels cross-fade between ink and white. It is a
// radiogroup underneath: arrows, Home and End move the choice.

export interface CleanSwitcherOption {
  value: string;
  label: string;
}

export interface CleanSwitcherProps {
  options: (CleanSwitcherOption | string)[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Height 40, 52 or 64px. Default "md". */
  size?: "sm" | "md" | "lg";
  /** Stretch the tray and share the width equally. */
  fullWidth?: boolean;
  "aria-label"?: string;
  className?: string;
}

const SIZES = {
  sm: { h: 40, pad: 4, px: 16, text: "text-[14px]", radius: 14 },
  md: { h: 52, pad: 5, px: 24, text: "text-[16px]", radius: 18 },
  lg: { h: 64, pad: 6, px: 30, text: "text-[19px]", radius: 22 },
};

export function CleanSwitcher({
  options: raw,
  value: controlled,
  defaultValue,
  onValueChange,
  size = "md",
  fullWidth = false,
  className,
  ...aria
}: CleanSwitcherProps) {
  const options = raw.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const [inner, setInner] = useState(defaultValue ?? options[0]?.value ?? "");
  const value = controlled ?? inner;
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const s = SIZES[size];
  const id = useId();

  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const [rect, setRect] = useState<{ x: number; w: number } | null>(null);
  const [moving, setMoving] = useState(false);

  useLayoutEffect(() => {
    const measure = () => {
      const el = refs.current[index];
      if (el) setRect({ x: el.offsetLeft, w: el.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    refs.current.forEach((el) => el && ro.observe(el));
    return () => ro.disconnect();
  }, [index, options.length]);

  // The first placement snaps; once the key has been painted in place, moves travel.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!rect || ready) return;
    const raf = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(raf);
  }, [rect, ready]);

  // A short squash while the key sets off, so the travel reads as weight.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setMoving(true);
    const t = window.setTimeout(() => setMoving(false), 160);
    return () => window.clearTimeout(t);
  }, [index]);

  const select = (i: number, viaKeyboard = false) => {
    const next = options[(i + options.length) % options.length];
    if (!next) return;
    if (controlled === undefined) setInner(next.value);
    onValueChange?.(next.value);
    if (viaKeyboard) refs.current[(i + options.length) % options.length]?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const map: Record<string, number> = { ArrowRight: index + 1, ArrowDown: index + 1, ArrowLeft: index - 1, ArrowUp: index - 1, Home: 0, End: options.length - 1 };
    if (e.key in map) {
      e.preventDefault();
      select(map[e.key], true);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={aria["aria-label"]}
      onKeyDown={onKeyDown}
      className={cn("relative isolate inline-flex select-none", fullWidth && "flex w-full", className)}
      style={{ padding: s.pad, borderRadius: s.radius + s.pad, background: CLEAN.tray, boxShadow: TRAY_SHADOW, fontFamily: CLEAN_FONT }}
    >
      {/* The black key. A first placement snaps; later ones travel. */}
      <span
        aria-hidden
        className="pointer-events-none absolute z-0 motion-reduce:!transition-none"
        style={{
          top: s.pad,
          height: s.h,
          left: 0,
          width: rect?.w ?? 0,
          opacity: rect ? 1 : 0,
          borderRadius: s.radius,
          background: GLOSS_BG,
          boxShadow: GLOSS_SHADOW,
          transform: `translateX(${rect?.x ?? 0}px) scaleY(${moving ? 0.96 : 1})`,
          transition: ready
            ? `transform 420ms cubic-bezier(0.34, 1.3, 0.5, 1), width 420ms cubic-bezier(0.34, 1.3, 0.5, 1)`
            : "none",
        }}
      >
        <GlossSheen radius={s.radius} />
      </span>
      {options.map((o, i) => {
        const on = i === index;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`${id}-${i}`}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            data-state={on ? "checked" : "unchecked"}
            onClick={() => select(i)}
            className={cn("relative z-10 font-medium tracking-[-0.01em] motion-reduce:!transition-none", s.text, FOCUS, fullWidth && "flex-1")}
            style={{
              height: s.h,
              paddingInline: s.px,
              borderRadius: s.radius,
              color: on ? "#f5f5f5" : CLEAN.inkSoft,
              transition: `color 260ms ${EASE}`,
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export default CleanSwitcher;
