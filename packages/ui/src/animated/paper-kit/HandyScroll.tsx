"use client";

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";

const INK = "var(--color-pc-ink, #2e2a33)";
const ROSE = "var(--color-pc-rose, #c2456b)";
const NOTE = "var(--color-pc-note, #fffdf6)";
const HAND = "var(--font-pc-hand, 'Caveat', cursive)";

// Tick lengths in px: a plain tick, a section tick, and the "you are here" tick.
const LEN = { tick: 9, section: 17, active: 34 };

// Small fixed wobble per tick (-0.5…0.5) so every tick looks drawn by hand, not ruled.
// Seeded from the index, so the server and client agree.
const wobble = (i: number) => {
  const r = Math.sin(i * 12.9898) * 43758.5453;
  return r - Math.floor(r) - 0.5;
};

type Section = { label: string; at: number; tick: number };

export type HandyScrollProps = {
  /** Which elements count as sections. Their label comes from data-handy, else aria-label, else their first heading. */
  selector?: string;
  /** Number of ticks on the ruler. */
  ticks?: number;
  /** Space between ticks in px. */
  gap?: number;
  /** Re-measure when this changes. Pass the pathname so each route gets its own ruler. */
  watch?: unknown;
  /** How far down the viewport (0–1) a section's top has to be to count as "reached". */
  offset?: number;
  /** How long the tag stays after scrolling stops, in ms. */
  idleMs?: number;
  /** Position and visibility. Hidden on small screens by default; there is no room for it there. */
  className?: string;
  /** Track a scrolling element instead of the page. Sections are looked up inside it. */
  container?: RefObject<HTMLElement | null>;
};

function labelOf(el: HTMLElement) {
  return (
    el.dataset.handy ||
    el.getAttribute("aria-label") ||
    el.querySelector("h1, h2, h3")?.textContent?.trim() ||
    ""
  );
}

export function HandyScroll({
  selector = "[data-handy]",
  ticks = 46,
  gap = 7,
  watch,
  offset = 0.3,
  idleMs = 1400,
  className = "fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 xl:block",
  container,
}: HandyScrollProps) {
  // layoutEffect: false so the container ref is attached before framer reads it
  // (otherwise it silently falls back to the document).
  const { scrollYProgress } = useScroll(
    container ? { container: container as RefObject<HTMLElement>, layoutEffect: false } : undefined,
  );
  const [sections, setSections] = useState<Section[]>([]);
  const [here, setHere] = useState(0); // tick under the current scroll position
  const [hover, setHover] = useState<number | null>(null); // hovered section tick
  const [awake, setAwake] = useState(false); // tag shows while scrolling
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Find the sections and where each one sits on the ruler.
  useEffect(() => {
    const box = container?.current ?? null;
    const measure = () => {
      const viewH = box ? box.clientHeight : window.innerHeight;
      const max = box ? box.scrollHeight - box.clientHeight : document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 0) return setSections([]);
      const originTop = box ? box.getBoundingClientRect().top - box.scrollTop : -window.scrollY;
      const used = new Set<number>();
      const found: Section[] = [];
      (box ?? document).querySelectorAll<HTMLElement>(selector).forEach((el) => {
        const label = labelOf(el);
        if (!label) return;
        const top = el.getBoundingClientRect().top - originTop - viewH * offset;
        const at = Math.min(1, Math.max(0, top / max));
        let tick = Math.round(at * (ticks - 1));
        while (used.has(tick) && tick < ticks - 1) tick++; // two sections never share a tick
        used.add(tick);
        found.push({ label, at, tick });
      });
      setSections(found.sort((a, b) => a.at - b.at));
    };
    const t = setTimeout(measure, 300); // let the new page lay out first
    const ro = new ResizeObserver(() => measure());
    if (box) {
      ro.observe(box);
      Array.from(box.children).forEach((c) => ro.observe(c));
    } else {
      ro.observe(document.body);
    }
    return () => {
      clearTimeout(t);
      ro.disconnect();
    };
  }, [selector, ticks, offset, watch, container]);

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    setHere(Math.round(v * (ticks - 1)));
    setAwake(true);
    if (idle.current) clearTimeout(idle.current);
    idle.current = setTimeout(() => setAwake(false), idleMs);
  });
  useEffect(
    () => () => {
      if (idle.current) clearTimeout(idle.current);
    },
    [],
  );

  const bySection = useMemo(() => new Map(sections.map((s) => [s.tick, s])), [sections]);
  const current = [...sections].reverse().find((s) => s.tick <= here + 1) ?? sections[0];
  const tagTick = hover ?? here;
  const tagLabel = hover !== null ? bySection.get(hover)?.label : current?.label;
  const showTag = !!tagLabel && (awake || hover !== null);

  if (!sections.length) return null;

  const jump = (s: Section) => {
    const box = container?.current;
    if (box) {
      box.scrollTo({ top: s.at * (box.scrollHeight - box.clientHeight) + 2, behavior: "smooth" });
      return;
    }
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: s.at * max + 2, behavior: "smooth" });
  };

  return (
    <nav
      aria-label="Sections on this page"
      className={className}
      style={{ height: (ticks - 1) * gap + 2 }}
      onMouseLeave={() => setHover(null)}
    >
      {Array.from({ length: ticks }, (_, i) => {
        const sec = bySection.get(i);
        const active = i === here;
        const lit = active || hover === i;
        const len = active ? LEN.active : sec ? LEN.section : LEN.tick;
        const w = wobble(i);
        const tick = (
          <svg width={LEN.active} height="6" viewBox={`0 0 ${LEN.active} 6`} className="block overflow-visible" aria-hidden>
            {/* Ink styles live on a plain <g>: framer-motion doesn't re-apply a motion.path's
                inline style on re-render, so the rose would stay stuck on the first tick. */}
            <g
              style={{
                stroke: lit ? ROSE : INK,
                strokeWidth: active ? 2.2 : sec ? 1.6 : 1.1,
                opacity: lit ? 1 : sec ? 0.55 : 0.25,
              }}
            >
              <motion.path
                initial={false}
                animate={{
                  d: `M${LEN.active - len} ${3 + w * 0.8} Q${LEN.active - len / 2} ${3 + w * 2.2} ${LEN.active} ${3 - w * 0.6}`,
                }}
                transition={{ type: "spring", stiffness: 300, damping: 26 }}
                fill="none"
                strokeLinecap="round"
              />
            </g>
          </svg>
        );
        return (
          <div key={i} className="absolute right-0" style={{ top: i * gap - 2 }}>
            {sec ? (
              <button
                type="button"
                aria-label={`Go to ${sec.label}`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                onClick={() => jump(sec)}
                className="-my-1.5 block py-1.5 pl-2 outline-none"
              >
                {tick}
              </button>
            ) : (
              tick
            )}
          </div>
        );
      })}

      {/* the paper tag */}
      <AnimatePresence>
        {showTag && (
          <motion.div
            key="tag"
            aria-hidden
            initial={{ opacity: 0, x: 8, rotate: 0 }}
            animate={{ opacity: 1, x: 0, rotate: -2, top: tagTick * gap - 14 }}
            exit={{ opacity: 0, x: 8 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="pointer-events-none absolute right-[46px] whitespace-nowrap"
          >
            <div
              className="relative rounded-[6px] px-2.5 py-0.5 text-[19px] leading-6 shadow-[0_6px_14px_-8px_rgba(60,40,20,0.45)]"
              style={{ background: NOTE, color: INK, border: `1.5px solid ${INK}`, fontFamily: HAND }}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={tagLabel}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="block"
                >
                  {tagLabel}
                </motion.span>
              </AnimatePresence>
              {/* the notch pointing at the tick */}
              <svg width="9" height="12" viewBox="0 0 9 12" className="absolute -right-[8px] top-1/2 -translate-y-1/2">
                <path d="M0.5 1 L8 6 L0.5 11" fill={NOTE} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
              </svg>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}

export default HandyScroll;
