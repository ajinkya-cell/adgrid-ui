"use client";

// The Home page's features grid: a ruled bento on the page's own black,
// built with the stageshow kit (copied from the stageshow skill's
// `ruled-bento` gold example and recast as Void UI).
//
//   Tile     Span   Kind        The one thing                              Moves
//   Install  2 × 1  Hero UI     `shadcn add …/split-flap-board.json`       files write, the count fills, Done prints
//   Count    1 × 1  Stat        the real number of components              counts up from 0
//   Springs  1 × 1  Diagram     a damped spring settling on its target     the curve draws, the dot lands
//   Try      2 × 1  Component   three live text scenes, tabbed             sliding tabs + panel cross-blur (transitions.dev)
//
// Two of five tiles are UI, one window. No kind sits next to itself, no real
// string repeats across tiles. Each picture is its own Stage at 1:1, pinned
// to its cell's bottom; the copy is page text. Each cell plays one beat,
// once, as it scrolls in, 110ms after the one before it in reading order.

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Caret, Count, Icon, Meter, Prompt, Stage, Window, useReducedMotion } from "@/components/stageshow/kit";
import type { Act, Layout } from "@/components/stageshow/kit";
import { SpotlightText } from "@ui/animated/spotlight-text/SpotlightText";
import { NumberTicker } from "@ui/animated/number-ticker/NumberTicker";
import { StreamingText } from "@ui/ai/StreamingText";
import { TypingIndicator } from "@ui/ai/TypingIndicator";
import { MessageActions } from "@ui/ai/MessageActions";
import { SegmentedControl } from "@ui/primitives/SegmentedControl";
import "./transitions.css";
import "./home-bento.css";

const STEP = 110;
const LEAD = 450;

type Beat = { on: boolean; fill?: boolean };
const before: Beat = { on: false };
const after: Beat = { on: true, fill: true };
const beat = (i: number) => async (a: Act<Beat>) => {
  await a.wait(LEAD + i * STEP);
  await a.set({ on: true });
};

function Tile({ area, title, children, picture }: { area: string; title: ReactNode; children?: ReactNode; picture?: ReactNode }) {
  return (
    <section className={`hb-cell hb-cell--${area}`} data-crop>
      {title ? (
        <p className="hb-copy">
          {title} {children}
        </p>
      ) : (
        children
      )}
      {picture}
    </section>
  );
}

// Measure the tile, not the page: a wide page can still contain a narrow tile.
function usePictureWidth(fallback = 320) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setWidth(Math.max(1, node.clientWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/* ---------------- Install (hero) ---------------- */

const install = async (a: Act<Beat>) => {
  await a.wait(LEAD);
  await a.set({ on: true });
  await a.wait(900);
  await a.set({ on: true, fill: true });
};

const FILES = ["SplitFlapBoard.tsx", "FlapBoard.tsx", "flap.ts"];

function Terminal({ on, fill, layout }: { on: boolean; fill?: boolean; layout: Layout }) {
  const wide = layout === "wide";
  return (
    <Window
      chrome="terminal"
      lights="grey"
      title={wide ? "my-app — zsh" : undefined}
      className="hb-term"
      body={{ "data-crop": "" }}
      data-on={on || undefined}
      data-fill={fill || undefined}
      data-layout={layout}
    >
      <div className="ss-term hb-term__body">
        <Prompt path="~/my-app">
          npx shadcn add {wide ? "voidui.in/r/split-flap-board" : "…/split-flap-board"}
        </Prompt>
        <div className="hb-out" style={{ ["--i" as string]: 0 }}>
          <span className="ok">✓</span> <span className="dim">Resolved</span> split-flap-board <span className="dim">+ framer-motion</span>
        </div>
        <div className="hb-out hb-write" style={{ ["--i" as string]: 1 }}>
          <span className="dim">Writing</span>
          <Meter className="hb-meter" value={fill ? 1 : 0} />
          <span className="hb-count">
            <Count value={fill ? 8 : 0} duration={1000} />
            <span className="dim">/8</span>
          </span>
        </div>
        {FILES.map((f, i) => (
          <div key={f} className="hb-out hb-file" style={{ ["--f" as string]: i }}>
            <span className="dim">{wide ? "  components/ui/split-flap-board/" : "  …/"}</span>
            {f}
          </div>
        ))}
        <div className="hb-out hb-done">
          <span className="ok">✓</span> Done <span className="dim">· the source is yours</span>
        </div>
        <Prompt path="~/my-app" className="hb-out hb-last">
          <Caret />
        </Prompt>
      </div>
    </Window>
  );
}

function Install() {
  const [ref, width] = usePictureWidth(640);
  return (
    <Tile
      area="hero"
      title={<b>One command, and it&apos;s yours.</b>}
      picture={
        <div ref={ref} className="hb-picture hb-picture--hero" style={{ ["--hb-picture-width" as string]: `${width}px` }}>
          <Stage<Beat> width={width} height={300} theme="dark" initial={before} poster={after} play="once" script={install} className="hb-stage">
            {(s) => <Terminal on={s.on} fill={s.fill} layout={width < 520 ? "compact" : "wide"} />}
          </Stage>
        </div>
      }
    >
      The source lands in your repo, not in node_modules.
    </Tile>
  );
}

/* ---------------- Count (stat) ---------------- */

function useInView<T extends Element>(delay: number) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let t = 0;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        t = window.setTimeout(() => setSeen(true), delay);
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(t);
    };
  }, [delay]);
  return [ref, seen] as const;
}

function Components({ total }: { total: number }) {
  const reduced = useReducedMotion();
  const [ref, seen] = useInView<HTMLDivElement>(LEAD + STEP);
  return (
    <Tile area="stat" title={null}>
      <div ref={ref} className="hb-stat">
        <span className="hb-stat-lead">
          <Icon name="bolt" filled size={16} className="hb-glyph" />
          Ships with
        </span>
        <span className="hb-stat-number">
          <Count value={seen || reduced ? total : 0} duration={1400} />
        </span>
        <span className="hb-stat-label">components, from a single button to a full page.</span>
      </div>
    </Tile>
  );
}

/* ---------------- Springs (diagram) ---------------- */

const SPRING_H = 220;

// A damped spring from rest to its target: overshoot, a smaller one back, settle.
function springPath(width: number) {
  const x0 = 24;
  const x1 = width - 36;
  const rest = 176;
  const target = 86;
  const pts: string[] = [];
  const n = 90;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const v = 1 - Math.exp(-5.2 * t) * Math.cos(13 * t);
    const x = x0 + (x1 - x0) * t;
    const y = rest + (target - rest) * v;
    pts.push(`${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return { d: pts.join(" "), x0, x1, rest, target };
}

function Springs() {
  const [ref, width] = usePictureWidth(320);
  const { d, x0, x1, target } = springPath(width);
  return (
    <Tile
      area="spring"
      title={<b>Springs, not curves.</b>}
      picture={
        <div ref={ref} className="hb-picture hb-picture--spring">
          <Stage<Beat> width={width} height={SPRING_H} theme="dark" initial={before} poster={after} play="once" script={beat(2)} className="hb-stage">
            {(s) => (
              <div className="hb-spring" data-on={s.on || undefined}>
                <svg className="hb-spring__plot" width={width} height={SPRING_H} aria-hidden>
                  <line x1={x0} x2={x1} y1={target} y2={target} className="hb-spring__target" />
                  <path d={d} className="hb-spring__curve" />
                  <path d={d} className="hb-spring__curve hb-spring__curve--lit" pathLength={1} />
                </svg>
                <span className="hb-spring__dot" style={{ left: x1, top: target }} />
                <span className="hb-spring__tag" style={{ right: 24, bottom: 22 }}>
                  stiffness 380 · damping 18
                </span>
              </div>
            )}
          </Stage>
        </div>
      }
    >
      Motion with mass that settles on its own.
    </Tile>
  );
}

/* ---------------- Try (live text scenes) ---------------- */
// Three real Void UI text components, each with a small partner, behind a
// sliding segmented control (transitions.dev "tabs sliding"); panels swap
// with its "panel reveal" cross-blur. Spotlight Text follows the cursor,
// Streaming Text lands after a Typing Indicator with Message Actions under
// it, and Number Ticker rolls when a Segmented Control flips.

const TRY_TABS = [
  { id: "spotlight", label: "Spotlight", hint: "Move your cursor over it" },
  { id: "stream", label: "Stream", hint: "Words settle as they land" },
  { id: "ticker", label: "Ticker", hint: "Flip the billing period" },
] as const;
type TryId = (typeof TRY_TABS)[number]["id"];

function SlidingTabs({ value, onChange }: { value: TryId; onChange: (id: TryId) => void }) {
  const barRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);

  // transitions.dev "tabs sliding": write the active tab's box onto the pill.
  // First paint and resizes snap (transition suspended, reflow, restore).
  const moveTo = (animate: boolean) => {
    const bar = barRef.current;
    const pill = pillRef.current;
    if (!bar || !pill) return;
    const tab = bar.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!tab) return;
    if (!animate) {
      const prev = pill.style.transition;
      pill.style.transition = "none";
      pill.style.transform = `translateX(${tab.offsetLeft}px)`;
      pill.style.width = `${tab.offsetWidth}px`;
      void pill.offsetWidth;
      pill.style.transition = prev;
    } else {
      pill.style.transform = `translateX(${tab.offsetLeft}px)`;
      pill.style.width = `${tab.offsetWidth}px`;
    }
  };

  const first = useRef(true);
  useLayoutEffect(() => {
    moveTo(!first.current);
    first.current = false;
  }, [value]);

  useEffect(() => {
    const onResize = () => moveTo(false);
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(onResize).catch(() => {});
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <div ref={barRef} className="t-tabs" role="tablist" aria-label="Try a component">
      <span ref={pillRef} className="t-tabs-pill" aria-hidden="true" />
      {TRY_TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          className="t-tab"
          aria-selected={value === t.id}
          aria-controls={`hb-try-${t.id}`}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/* Stream: thinking, then the reply streams in, then its actions settle under it.
   Replays each time the tab is opened, so the scene always has a beginning. */
const REPLY = "Void UI ships the source, not a package. Every component lands in your repo, ready to bend.";

function StreamScene({ active }: { active: boolean }) {
  const [phase, setPhase] = useState<"idle" | "thinking" | "streaming" | "done">("idle");
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (!active) {
      setPhase("idle");
      return;
    }
    setPhase("thinking");
    const t = window.setTimeout(() => setPhase("streaming"), 1100);
    return () => clearTimeout(t);
  }, [active, run]);

  return (
    <div className="hb-stream">
      <div className="hb-stream__slot">
        <div className="t-panel-slide hb-stream__layer" data-open={phase === "thinking"}>
          <TypingIndicator variant="shimmer" label="Thinking" />
        </div>
        <div className="t-panel-slide hb-stream__layer" data-open={phase === "streaming" || phase === "done"}>
          {phase === "streaming" || phase === "done" ? (
            <StreamingText key={run} text={REPLY} reveal wordInterval={55} onComplete={() => setPhase("done")} className="hb-stream__text" />
          ) : null}
        </div>
      </div>
      <div className="t-panel-slide hb-stream__actions" data-open={phase === "done"}>
        <MessageActions copyText={REPLY} onRegenerate={() => setRun((n) => n + 1)} size="sm" />
      </div>
    </div>
  );
}

/* Ticker: a price that rolls between billing periods. */
const PERIODS = [
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

function TickerScene() {
  const [period, setPeriod] = useState("monthly");
  const yearly = period === "yearly";
  return (
    <div className="hb-ticker">
      <div className="hb-ticker__price">
        <NumberTicker value={yearly ? 192 : 24} prefix="$" className="hb-ticker__number" />
        <span className="hb-ticker__unit">
          <span className="t-panel-slide hb-ticker__unit-layer" data-open={!yearly}>/ month</span>
          <span className="t-panel-slide hb-ticker__unit-layer" data-open={yearly}>/ year · save 33%</span>
        </span>
      </div>
      <SegmentedControl options={PERIODS} value={period} onValueChange={setPeriod} size="sm" aria-label="Billing period" />
    </div>
  );
}

function Try() {
  const [tab, setTab] = useState<TryId>("spotlight");
  const hint = TRY_TABS.find((t) => t.id === tab)!.hint;

  return (
    <Tile
      area="try"
      title={<b>Type that reacts.</b>}
      picture={
        <div className="hb-picture hb-picture--try">
          <div className="hb-try">
            <div className="hb-try__bar">
              <SlidingTabs value={tab} onChange={setTab} />
              <span className="hb-try__hint" aria-live="polite">{hint}</span>
            </div>
            <div className="hb-try__stage">
              <div id="hb-try-spotlight" role="tabpanel" className="t-panel-slide hb-try__panel" data-open={tab === "spotlight"} inert={tab !== "spotlight"}>
                <SpotlightText text="void ui" fontSize="clamp(60px, 15cqw, 88px)" spotlightRadius={120} />
              </div>
              <div id="hb-try-stream" role="tabpanel" className="t-panel-slide hb-try__panel hb-try__panel--left" data-open={tab === "stream"} inert={tab !== "stream"}>
                <StreamScene active={tab === "stream"} />
              </div>
              <div id="hb-try-ticker" role="tabpanel" className="t-panel-slide hb-try__panel" data-open={tab === "ticker"} inert={tab !== "ticker"}>
                <TickerScene />
              </div>
            </div>
          </div>
        </div>
      }
    >
      Live components, not recordings. Hover, watch and flip.
    </Tile>
  );
}

export function HomeBento({ total }: { total: number }) {
  return (
    <div className="home-bento">
      <div className="hb-grid">
        <Install />
        <Components total={total} />
        <Springs />
        <Try />
      </div>
    </div>
  );
}
