"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type RefObject } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "../../lib/utils";
import { hatchTile } from "../HatchedText";

// Decorations for RotatingWord. Each one wraps a word and dresses it in something from the trade
// the word names: a redline for branding, a selection frame for design, a devtools highlight for
// technology, a keyframe track for motion, a diff line for code. They know nothing about rotation:
// `active` says whether the dressing is on, and the word's own layout never changes with it, so the
// slot can measure a word once and trust that width.

export interface DecorationProps {
  children: string;
  /** Whether the dressing is shown. The word's box is the same either way. */
  active: boolean;
}

export type Decoration = ComponentType<DecorationProps>;

const EASE_OUT = [0.32, 0.72, 0, 1] as const;
const EASE_IN = [0.4, 0, 1, 1] as const;
const SPRING = { type: "spring", stiffness: 520, damping: 30 } as const;
const EXIT = { opacity: 0, transition: { duration: 0.16, ease: EASE_IN } };

/** The element's rendered size in whole px, kept current through resizes and font loads. */
function useBox(ref: RefObject<HTMLElement | null>) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setBox({ w: Math.round(el.offsetWidth), h: Math.round(el.offsetHeight) });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  useEffect(() => {
    let alive = true;
    document.fonts?.ready.then(() => {
      const el = ref.current;
      if (alive && el) setBox({ w: Math.round(el.offsetWidth), h: Math.round(el.offsetHeight) });
    });
    return () => {
      alive = false;
    };
  }, [ref]);
  return box;
}

/** No dressing: the plain word. */
export function Plain({ children }: DecorationProps) {
  return <span className="inline-block">{children}</span>;
}

const RED = "#ff5a36"; // void-lint-ignore: redline ink, the colour of a spec sheet's dimension lines

/** A designer's dimension line under the word, with its measured width in a badge. */
export function Redline({ children, active }: DecorationProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const { w } = useBox(ref);
  const reduce = useReducedMotion() ?? false;
  return (
    <span ref={ref} className="relative inline-block">
      {children}
      <AnimatePresence>
        {active && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-[calc(100%+0.08em)] block h-[0.32em] min-h-[11px]"
            initial={{ opacity: 1 }}
            exit={EXIT}
          >
            <motion.span
              className="absolute inset-x-0 top-1/2 block h-px"
              style={{ background: RED }}
              initial={reduce ? { opacity: 0 } : { scaleX: 0 }}
              animate={reduce ? { opacity: 1 } : { scaleX: 1 }}
              transition={{ duration: 0.32, ease: EASE_OUT }}
            />
            {["left-0", "right-0"].map((side, i) => (
              <motion.span
                key={side}
                className={cn("absolute top-0 block h-full w-px", side)}
                style={{ background: RED }}
                initial={reduce ? { opacity: 0 } : { scaleY: 0 }}
                animate={reduce ? { opacity: 1 } : { scaleY: 1 }}
                transition={{ duration: 0.18, ease: EASE_OUT, delay: reduce ? 0 : 0.22 + i * 0.03 }}
              />
            ))}
            <span className="absolute left-1/2 top-1/2 block -translate-x-1/2 -translate-y-1/2">
              <motion.span
                className="block rounded-[3px] px-[0.35em] font-mono text-[max(10px,0.27em)] font-semibold leading-[1.45] tracking-normal text-white tabular-nums"
                style={{ background: RED }}
                initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={reduce ? { duration: 0.2 } : { ...SPRING, delay: 0.18 }}
              >
                {w}
              </motion.span>
            </span>
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

// A dotted copy of the glyphs, offset down and right: a print-style halftone drop shadow.
const DOTS = "radial-gradient(circle at center, rgba(255,255,255,0.7) 1px, transparent 1.35px)";

/** A halftone drop shadow slides out from under the letters. */
export function Halftone({ children, active }: DecorationProps) {
  const reduce = useReducedMotion() ?? false;
  return (
    <span className="relative inline-block">
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0 block select-none bg-clip-text text-transparent [-webkit-background-clip:text]" // void-lint-ignore: clips a monochrome dot texture, not a hue gradient
        style={{ backgroundImage: DOTS, backgroundSize: "3px 3px" }}
        initial={false}
        animate={
          active || reduce
            ? { opacity: active ? 1 : 0, x: "0.07em", y: "0.09em" }
            : { opacity: 0, x: "0em", y: "0em" }
        }
        transition={{ duration: active ? 0.34 : 0.16, ease: active ? EASE_OUT : EASE_IN }}
      >
        {children}
      </motion.span>
      <span className="relative">{children}</span>
    </span>
  );
}

const CYAN = "#38bdf8"; // void-lint-ignore: a design tool's selection blue
const CORNERS = ["-left-[3px] -top-[3px]", "-right-[3px] -top-[3px]", "-bottom-[3px] -right-[3px]", "-bottom-[3px] -left-[3px]"];

/** A design tool's selection frame, with handles landing on the corners. */
export function Selection({ children, active }: DecorationProps) {
  const reduce = useReducedMotion() ?? false;
  return (
    <span className="relative inline-block">
      {children}
      <AnimatePresence>
        {active && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute -inset-x-[0.1em] -inset-y-[0.02em] block"
            initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1, transition: { duration: 0.22, ease: EASE_OUT } }}
            exit={EXIT}
          >
            <span className="absolute inset-0 block border" style={{ borderColor: CYAN }} />
            {CORNERS.map((corner, i) => (
              <motion.span
                key={corner}
                className={cn("absolute block size-[6px] border bg-white", corner)}
                style={{ borderColor: CYAN }}
                initial={reduce ? false : { scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ ...SPRING, delay: reduce ? 0 : 0.06 + i * 0.03 }}
              />
            ))}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/** The word set in monospace under a browser devtools element highlight, with its tag and size. */
export function Inspect({ children, active }: DecorationProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const { w, h } = useBox(ref);
  const reduce = useReducedMotion() ?? false;
  const selector = `span.${children.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <span ref={ref} className="relative inline-block font-mono tracking-[-0.04em]">
      <AnimatePresence>
        {active && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-0 block"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.2, ease: EASE_OUT } }}
            exit={EXIT}
          >
            {/* Padding box (green) around the content box (blue), in the devtools overlay colours. */}
            <span className="absolute -inset-[3px] block bg-[rgba(147,196,125,0.5)]" /> {/* void-lint-ignore: devtools padding green */}
            <span className="absolute inset-0 block bg-[rgba(111,168,220,0.62)]" /> {/* void-lint-ignore: devtools content blue */}
            <motion.span
              className="absolute left-0 top-[calc(100%+8px)] flex h-5 items-center gap-1.5 whitespace-nowrap rounded-[4px] bg-white px-1.5 font-sans text-[11px] font-medium leading-none tracking-normal shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, ease: EASE_OUT, delay: reduce ? 0 : 0.08 }}
            >
              <span className="text-[#881280]">{selector}</span> {/* void-lint-ignore: devtools tag purple */}
              <span className="text-neutral-500 tabular-nums">
                {w} × {h}
              </span>
            </motion.span>
          </motion.span>
        )}
      </AnimatePresence>
      <span className="relative">{children}</span>
    </span>
  );
}

const GREEN = "#3ecf8e"; // void-lint-ignore: an animation timeline's keyframe green

/** A timeline track under the word: the line draws left to right between two keyframe diamonds. */
export function Keyframes({ children, active }: DecorationProps) {
  const reduce = useReducedMotion() ?? false;
  return (
    <span className="relative inline-block">
      {children}
      <AnimatePresence>
        {active && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-[calc(100%+0.1em)] block h-[9px]"
            initial={{ opacity: 1 }}
            exit={reduce ? EXIT : { clipPath: "inset(0 100% 0 0)", transition: { duration: 0.2, ease: EASE_IN } }}
            style={{ clipPath: "inset(0 0% 0 0)" }}
          >
            <motion.span
              className="absolute inset-x-[4px] top-[3.75px] block h-[1.5px] origin-left"
              style={{ background: GREEN }}
              initial={reduce ? { opacity: 0 } : { scaleX: 0 }}
              animate={reduce ? { opacity: 1 } : { scaleX: 1 }}
              transition={{ duration: 0.4, ease: EASE_OUT, delay: reduce ? 0 : 0.06 }}
            />
            {[
              { side: "left-0", delay: 0 },
              { side: "right-0", delay: 0.4 },
            ].map(({ side, delay }) => (
              <motion.span
                key={side}
                className={cn("absolute top-[1px] block size-[7px]", side)}
                initial={reduce ? { opacity: 0 } : { scale: 0 }}
                animate={reduce ? { opacity: 1 } : { scale: 1 }}
                transition={reduce ? { duration: 0.2 } : { ...SPRING, delay }}
              >
                <span className="block size-full rotate-45 rounded-[1px]" style={{ background: GREEN }} />
              </motion.span>
            ))}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

/** The word as an added line in a diff: a `+` gutter and a green wash. */
export function DiffAdd({ children, active }: DecorationProps) {
  const fade = { duration: active ? 0.26 : 0.16, ease: active ? EASE_OUT : EASE_IN };
  return (
    <span className="relative inline-flex items-baseline overflow-hidden rounded-[0.1em]">
      <span className="relative px-[0.18em]">
        <motion.span
          aria-hidden
          className="absolute inset-0 block bg-[rgba(46,160,67,0.42)]" // void-lint-ignore: diff gutter green
          initial={false}
          animate={{ opacity: active ? 1 : 0 }}
          transition={fade}
        />
        <motion.span
          aria-hidden
          className="relative font-mono text-[0.8em] text-[#3fb950]" // void-lint-ignore: diff plus green
          initial={false}
          animate={{ opacity: active ? 1 : 0 }}
          transition={fade}
        >
          +
        </motion.span>
      </span>
      <span className="relative pl-[0.22em] pr-[0.16em]">
        <motion.span
          aria-hidden
          className="absolute inset-0 block bg-[rgba(46,160,67,0.16)]" // void-lint-ignore: diff line green
          initial={false}
          animate={{ opacity: active ? 1 : 0 }}
          transition={{ ...fade, delay: active ? 0.06 : 0 }}
        />
        <span className="relative">{children}</span>
      </span>
    </span>
  );
}

/** The glyphs wipe from solid to fine diagonal hatching, top down, like a layer fill. */
export function Hatched({ children, active }: DecorationProps) {
  const reduce = useReducedMotion() ?? false;
  const wipe = { duration: active ? 0.34 : 0.18, ease: active ? EASE_OUT : EASE_IN };
  return (
    <span className="relative inline-block">
      <motion.span
        className="relative block"
        initial={false}
        animate={reduce ? { opacity: active ? 0 : 1 } : { clipPath: active ? "inset(100% 0 0 0)" : "inset(0% 0 0 0)" }}
        transition={wipe}
      >
        {children}
      </motion.span>
      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-0 block select-none bg-clip-text text-transparent [-webkit-background-clip:text]" // void-lint-ignore: clips a monochrome hatch texture, not a hue gradient
        style={{
          backgroundImage: `${hatchTile(2, 1, "left", 1)}, linear-gradient(rgba(255,255,255,0.12), rgba(255,255,255,0.12))`,
          backgroundSize: "2px 2px, 100% 100%",
        }}
        initial={false}
        animate={reduce ? { opacity: active ? 1 : 0 } : { clipPath: active ? "inset(0 0 0% 0)" : "inset(0 0 100% 0)" }}
        transition={wipe}
      >
        {children}
      </motion.span>
    </span>
  );
}

export const DECORATIONS = {
  plain: Plain,
  redline: Redline,
  halftone: Halftone,
  selection: Selection,
  inspect: Inspect,
  keyframes: Keyframes,
  diff: DiffAdd,
  hatched: Hatched,
} satisfies Record<string, Decoration>;

export type DecorationName = keyof typeof DECORATIONS;
