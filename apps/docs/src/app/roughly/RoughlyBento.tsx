"use client";

// "In context": Roughly's marks doing real jobs on real-looking surfaces,
// built with the stageshow kit as a ruled bento (see the skill's
// `ruled-bento` gold example and references/bento.md).
//
//   Tile     Span   Kind        The one thing                                  Marks
//   Pricing  2 × 1  Hero UI     a pricing page; the Pro plan circled + arrow   Circle, Arrow, Underline
//   Shift    1 × 1  Stat        "0 px" of layout shift                         Underline under the number
//   Marks    1 × 1  Collection  ten words, each wearing its own mark           all ten, small
//   Review   2 × 1  Object      a paper draft with an editor's pass            Strike, Highlight, Bracket, Sticky
//
// Two of four tiles show product UI, one window. The marks draw themselves as
// each tile scrolls in (Roughly's own in-view trigger), staggered by tile in
// reading order. The window renders at its slot's measured width, 1:1, so
// Roughly measures true boxes.

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Window } from "@/components/stageshow/kit";
import { RoughCircle } from "@ui/animated/roughly/RoughCircle";
import { RoughUnderline } from "@ui/animated/roughly/RoughUnderline";
import { RoughStrike } from "@ui/animated/roughly/RoughStrike";
import { RoughCross } from "@ui/animated/roughly/RoughCross";
import { RoughBracket } from "@ui/animated/roughly/RoughBracket";
import { RoughHighlight } from "@ui/animated/roughly/RoughHighlight";
import { RoughBox } from "@ui/animated/roughly/RoughBox";
import { RoughArrow } from "@ui/animated/roughly/RoughArrow";
import { RoughCheck } from "@ui/animated/roughly/RoughCheck";
import { RoughSticky } from "@ui/animated/roughly/RoughSticky";
import "./roughly-bento.css";

// One pen across the set: indigo on paper, a lighter indigo on black.
const INK = "#4f46e5";
const INK_DARK = "#8b8df0";
const STEP = 180;

function Tile({ area, title, children, picture }: { area: string; title?: ReactNode; children?: ReactNode; picture?: ReactNode }) {
  return (
    <section className={`rbx-cell rbx-cell--${area}`}>
      {title ? (
        <p className="rbx-copy">
          {title} {children}
        </p>
      ) : (
        children
      )}
      {picture}
    </section>
  );
}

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

/* ---------------- Pricing (hero) ---------------- */

const PLANS = [
  { name: "Starter", price: "$0", note: "For trying it out" },
  { name: "Pro", price: "$24", note: "per seat / month", pick: true },
  { name: "Team", price: "$59", note: "per seat / month" },
];

function PricingPage({ compact }: { compact: boolean }) {
  const plans = compact ? PLANS.slice(0, 2) : PLANS;
  return (
    <Window url="ledgerly.app/pricing" urlShape="pill" className="rbx-window" body={{ "data-crop": "" }}>
      <div className="rbx-pricing" data-compact={compact || undefined}>
        <div className="rbx-pricing__head">
          <span className="rbx-eyebrow">Pricing</span>
          <h3 className="rbx-pricing__title">Pick a plan</h3>
        </div>
        <div className="rbx-plans">
          {plans.map((p) => (
            <div key={p.name} className="rbx-plan" data-pick={p.pick || undefined}>
              <span className="rbx-plan__name">
                {p.pick ? (
                  <RoughArrow
                    placement={compact ? "top" : "top-right"}
                    variant="curved"
                    color={INK}
                    strokeWidth={2}
                    distance={46}
                    label="most teams pick this"
                    labelFont="caveat"
                    labelFontSize={22}
                    labelColor={INK}
                    animationDelay={1300}
                  >
                    {p.name}
                  </RoughArrow>
                ) : (
                  p.name
                )}
              </span>
              <span className="rbx-plan__price">
                {p.pick ? (
                  <RoughCircle color={INK} strokeWidth={2.5} paddingX={10} paddingY={3} animationDelay={650}>
                    {p.price}
                  </RoughCircle>
                ) : (
                  p.price
                )}
              </span>
              <span className="rbx-plan__note">{p.note}</span>
              <span className="rbx-plan__cta">{p.pick ? "Start free trial" : "Get started"}</span>
              <span className="rbx-line" style={{ width: "86%" }} />
              <span className="rbx-line" style={{ width: "70%" }} />
              <span className="rbx-line" style={{ width: "78%" }} />
            </div>
          ))}
        </div>
      </div>
    </Window>
  );
}

function Pricing() {
  const [ref, width] = usePictureWidth(640);
  return (
    <Tile
      area="hero"
      title={<b>Point at the plan.</b>}
      picture={
        <div ref={ref} className="rbx-picture">
          {/* A still with live Roughly marks: a Stage with no script is "still"
              and switches off every CSS animation inside it, which would leave
              the circle undrawn. So the window sits in a plain light-themed
              stage surface (tokens only) and Roughly animates on its own. */}
          <div className="ss-stage rbx-surface" data-theme="light" style={{ width, height: 300 }}>
            <PricingPage compact={width < 560} />
          </div>
        </div>
      }
    >
      A circle and an arrow say “this one” louder than any badge.
    </Tile>
  );
}

/* ---------------- Shift (stat) ---------------- */

function Shift() {
  return (
    <Tile area="stat">
      <div className="rbx-stat">
        <span className="rbx-stat-lead">Layout shift</span>
        <span className="rbx-stat-number">
          <RoughUnderline color={INK_DARK} strokeWidth={3} animationDelay={STEP + 400}>
            0<span className="rbx-stat-unit">px</span>
          </RoughUnderline>
        </span>
        <span className="rbx-stat-label">Marks are SVG laid over the text, so the words never move.</span>
      </div>
    </Tile>
  );
}

/* ---------------- Marks (collection) ---------------- */

function Marks() {
  const d = (i: number) => 2 * STEP + 300 + i * 120;
  const s = { color: INK_DARK, strokeWidth: 2 };
  return (
    <Tile
      area="marks"
      title={<b>Ten marks, one hand.</b>}
      picture={
        <div className="rbx-picture rbx-picture--marks">
          <ul className="rbx-specimens">
            <li><RoughCircle {...s} paddingX={6} paddingY={4} animationDelay={d(0)}>circle</RoughCircle></li>
            <li><RoughUnderline {...s} animationDelay={d(1)}>underline</RoughUnderline></li>
            <li><RoughHighlight color="#6366f1" opacity={0.55} animationDelay={d(2)}>highlight</RoughHighlight></li>
            <li><RoughBox {...s} animationDelay={d(3)}>box</RoughBox></li>
            <li><RoughStrike {...s} animationDelay={d(4)}>strike</RoughStrike></li>
            <li><RoughCross {...s} variant="single" animationDelay={d(5)}>cross</RoughCross></li>
            <li><RoughCheck {...s} mark="check" animationDelay={d(6)} as="span">check</RoughCheck></li>
            <li><RoughUnderline {...s} variant="wavy" animationDelay={d(7)}>wavy</RoughUnderline></li>
            <li><RoughBracket {...s} side="left" bracketStyle="square" bracketPadding={6} animationDelay={d(8)}>bracket</RoughBracket></li>
            <li><RoughUnderline {...s} variant="double" animationDelay={d(9)}>double</RoughUnderline></li>
          </ul>
        </div>
      }
    >
      Arrows and sticky notes too.
    </Tile>
  );
}

/* ---------------- Review (object) ---------------- */

function Review() {
  const d = 3 * STEP;
  const [ref, width] = usePictureWidth(640);
  const narrow = width < 560;
  return (
    <Tile
      area="review"
      title={<b>Review it like paper.</b>}
      picture={
        <div ref={ref} className="rbx-picture rbx-picture--review" data-narrow={narrow || undefined}>
          <article className="rbx-paper">
            <span className="rbx-paper__meta">Draft 3 · Launch post</span>
            <h4 className="rbx-paper__title">Why we rebuilt the editor</h4>
            <p>
              Our old editor was{" "}
              <RoughStrike color="#dc2626" strokeWidth={2} animationDelay={d + 300}>
                very extremely
              </RoughStrike>{" "}
              slow on long documents, so we{" "}
              <RoughHighlight color="#fde047" opacity={0.75} animationDelay={d + 800}>
                rewrote the renderer from scratch
              </RoughHighlight>{" "}
              and kept every shortcut you already know.
            </p>
            <div className="rbx-paper__aside">
              <RoughBracket side="left" bracketStyle="curly" color={INK} strokeWidth={2} bracketPadding={10} animationDelay={d + 1200}>
                <p>
                  Typing stays under a frame at 40,000 words. Search, undo and comments all run off the main thread.
                </p>
              </RoughBracket>
            </div>
            <p>
              <RoughSticky
                note="lead with this?"
                placement={narrow ? "bottom" : "right"}
                paper="#fde68a"
                color="#1f2937"
                font="caveat"
                fontSize={22}
                rotate={-3}
                width={150}
                animationDelay={d + 1700}
              >
                It ships to everyone on Monday.
              </RoughSticky>
            </p>
          </article>
        </div>
      }
    >
      Strike, highlight and leave a note where the reader will see it.
    </Tile>
  );
}

export function RoughlyBento() {
  return (
    <div className="roughly-bento">
      <div className="rbx-grid">
        <Pricing />
        <Shift />
        <Marks />
        <Review />
      </div>
    </div>
  );
}
