# HandyScroll — a pencil-drawn ruler that tracks where you are on the page

A thin ruler of hand-drawn pencil ticks sits on the right edge of the screen. Every section on the page gets a longer, darker tick. The tick at your current scroll position stretches out in rose ink and springs along as you scroll. A small paper tag with a notch, written in handwriting, names the section you're reading. The tag shows while you scroll and fades out about a second after you stop. Hovering over a section tick shows that section's name, and clicking it scrolls smoothly there.

It finds the sections on its own: anything marked `data-handy="Label"` gets a tick. So every page gets its own ruler with no extra setup.

Part of the **Postcard aesthetic** section. See [README](./README.md) for the shared palette.

> **For the implementing Claude:** reproduce this exactly. Ticks are SVG paths with a small, fixed per-tick wobble (seeded, not random), so the server and client draw the same ruler. Section positions are measured from the DOM once, then again whenever the page's size changes (a `ResizeObserver` on `<body>`). Measurements are never taken on every scroll.

## Requirements

- React 18+, **Tailwind CSS v4**, `framer-motion` 11+.
- A handwriting font for the tag (Caveat works). It reads `--font-pc-hand` and falls back to `"Caveat", cursive`.
- Client component (`"use client"`).

## 1. (Optional) palette tokens

The component falls back to built-in colours, so this step is only needed to theme it. In the stylesheet that has `@import "tailwindcss";`:

```css
@theme static {
  --color-pc-ink: #2e2a33;     /* ticks and tag outline */
  --color-pc-rose: #c2456b;    /* the "you are here" tick */
  --color-pc-note: #fffdf6;    /* tag paper */
  --font-pc-hand: "Caveat", cursive;
}

/* at night, flip the ink so the ticks show on a dark desk */
[data-theme="night"] {
  --color-pc-ink: #efe7da;
}
```

## 2. Add the component

`HandyScroll.tsx`:

```tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
};

function labelOf(el: HTMLElement) {
  return (
    el.dataset.handy ||
    el.getAttribute("aria-label") ||
    el.querySelector("h1, h2, h3")?.textContent?.trim() ||
    ""
  );
}

export default function HandyScroll({
  selector = "[data-handy]",
  ticks = 46,
  gap = 7,
  watch,
  offset = 0.3,
  idleMs = 1400,
  className = "fixed right-4 top-1/2 z-40 hidden -translate-y-1/2 xl:block",
}: HandyScrollProps) {
  const { scrollYProgress } = useScroll();
  const [sections, setSections] = useState<Section[]>([]);
  const [here, setHere] = useState(0); // tick under the current scroll position
  const [hover, setHover] = useState<number | null>(null); // hovered section tick
  const [awake, setAwake] = useState(false); // tag shows while scrolling
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Find the sections and where each one sits on the ruler.
  useEffect(() => {
    const measure = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max <= 0) return setSections([]);
      const used = new Set<number>();
      const found: Section[] = [];
      document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
        const label = labelOf(el);
        if (!label) return;
        const top = el.getBoundingClientRect().top + window.scrollY - window.innerHeight * offset;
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
    ro.observe(document.body);
    return () => {
      clearTimeout(t);
      ro.disconnect();
    };
  }, [selector, ticks, offset, watch]);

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
            <motion.path
              initial={false}
              animate={{
                d: `M${LEN.active - len} ${3 + w * 0.8} Q${LEN.active - len / 2} ${3 + w * 2.2} ${LEN.active} ${3 - w * 0.6}`,
              }}
              transition={{ type: "spring", stiffness: 300, damping: 26 }}
              fill="none"
              strokeLinecap="round"
              style={{
                stroke: lit ? ROSE : INK,
                strokeWidth: active ? 2.2 : sec ? 1.6 : 1.1,
                opacity: lit ? 1 : sec ? 0.55 : 0.25,
              }}
            />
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
```

## 3. Use it

Mark each section, then mount the ruler once in the root layout:

```tsx
<section data-handy="Hello">…</section>
<section data-handy="Things I've built">…</section>
<footer data-handy="Say hi">…</footer>
```

```tsx
// app/layout.tsx (Next.js App Router)
"use client"; // or wrap HandyScroll in a small client component
import { usePathname } from "next/navigation";
import HandyScroll from "@/components/HandyScroll";

export function Ruler() {
  return <HandyScroll watch={usePathname()} />;
}
```

If your section headings already go through one shared component, put `data-handy` on that component, built from the heading text. Then every page gets a ruler for free. In the original portfolio, `SectionTitle` sets `data-handy={before + italic + after}`.

### Props

| Prop | Default | What it does |
| --- | --- | --- |
| `selector` | `"[data-handy]"` | Which elements count as sections. Label order: `data-handy`, then `aria-label`, then the first `h1`–`h3` inside. |
| `ticks` | `46` | How many ticks the ruler has. |
| `gap` | `7` | Pixels between ticks. The ruler is `(ticks − 1) × gap` tall. |
| `watch` | — | Re-measure when this value changes. Pass the pathname. |
| `offset` | `0.3` | A section counts as reached when its top is 30% of the way down the viewport. |
| `idleMs` | `1400` | How long the tag lingers after scrolling stops. |
| `className` | `fixed right-4 top-1/2 … hidden xl:block` | Where it sits and when it shows. |

## How it works (base knowledge)

- **Ruler, not scrollbar.** Scroll progress (0–1) maps onto `ticks` evenly spaced slots. Each section's top (minus `offset` of the viewport) maps onto a slot the same way, so a section's tick lines up with the moment you reach it. If two sections land on the same slot, the later one moves down a tick.
- **The "here" tick** is just the slot nearest to the current progress. Its path is animated, not swapped, so it grows out from the right edge with a spring.
- **Hand-drawn feel:** each tick is a quadratic curve whose two ends and middle are nudged by a fixed per-index wobble. Same index, same wobble, every render.
- **The tag** is one element that springs between ticks (`animate.top`), so it slides rather than jumping. The label inside cross-fades when it changes.
- **Why measure on body resize:** images and fonts loading, accordions opening and route changes all change the page height. One `ResizeObserver` on `<body>` catches all of them without listening to scroll.

## Tips

- Keep labels short (2–4 words). The tag doesn't wrap.
- To make it work as page navigation, give every section a label. To keep it purely decorative, label only the big ones.
- On pages with only one section it still shows progress, but the tag always says the same thing. Consider hiding it there (`className="hidden"`).
- It pairs well with `InkWashProgress` from [PaperKit](./paper-kit.md), a watercolour strip along the top edge.
