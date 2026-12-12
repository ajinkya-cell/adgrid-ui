"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { useBlast } from "@/components/site/blast/BlastProvider";
import { CONTACT } from "./contact.config";
import { rollReel, setReel } from "./reel";

/* ── Inspiration marquee ─────────────────────────────────────────────
   Two rows drifting in opposite directions. Hovering a row stops it, the
   chip lifts with the transitions.dev avatar-group spring, and its note opens. */
export function InspirationMarquee() {
  const people = CONTACT.inspirations;
  const half = Math.ceil(people.length / 2);
  const rows = [people.slice(0, half), people.slice(half)];
  return (
    <section aria-labelledby="inspired-by" className="space-y-1">
      <p id="inspired-by" className="px-1 font-geist-pixel text-[11px] uppercase tracking-[0.14em] text-neutral-500">
        People who made me do this
      </p>
      {rows.map((row, i) => (
        <MarqueeRow key={i} people={[...row, ...row]} reverse={i === 1} />
      ))}
    </section>
  );
}

function MarqueeRow({ people, reverse }: { people: readonly (typeof CONTACT.inspirations)[number][]; reverse: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);

  // transitions.dev 11: set the timing function inline before writing the vars.
  const setShifts = (track: HTMLElement | null, activeIdx: number | null, phase: "in" | "out") => {
    const root = rootRef.current;
    if (!root) return;
    const cs = getComputedStyle(root);
    const num = (n: string, fb: number) => {
      const v = parseFloat(cs.getPropertyValue(n));
      return Number.isFinite(v) ? v : fb;
    };
    const lift = num("--avatar-lift", -4);
    const falloff = num("--avatar-falloff", 0.45);
    const scale = num("--avatar-scale", 1.05);
    const tf = cs.getPropertyValue(phase === "out" ? "--avatar-ease-out" : "--avatar-ease-in").trim();
    const scope = activeIdx == null ? root : track ?? root;
    scope.querySelectorAll<HTMLElement>(".t-avatar").forEach((el, i) => {
      el.style.transitionTimingFunction = tf;
      if (activeIdx == null) {
        el.style.setProperty("--shift", "0px");
        el.style.setProperty("--scale-active", "1");
        return;
      }
      const d = Math.abs(i - activeIdx);
      el.style.setProperty("--shift", (lift * Math.pow(falloff, d)).toFixed(3) + "px");
      el.style.setProperty("--scale-active", i === activeIdx ? String(scale) : "1");
    });
  };

  // Two identical tracks side by side make the loop seamless; the second is hidden from AT.
  return (
    <div ref={rootRef} className="contact-marquee" data-dir={reverse ? "reverse" : "forward"} onMouseLeave={() => setShifts(null, null, "out")}>
      {[0, 1].map((copy) => (
        <ul key={copy} className="contact-marquee-track" aria-hidden={copy === 1 || undefined}>
          {people.map((p, i) => (
            <li
              key={`${p.name}-${i}`}
              className="t-avatar"
              aria-hidden={copy === 0 && i >= people.length / 2 ? true : undefined}
              onMouseEnter={(e) => setShifts(e.currentTarget.parentElement, i, "in")}>
              <a
                href={p.href}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={copy === 1 || i >= people.length / 2 ? -1 : undefined}
                className="contact-chip"
              >
                <span className="contact-chip-pixel" aria-hidden="true" />
                {p.name}
                <span className="contact-chip-note">
                  <span>· {p.note}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

/* ── Pixel portrait ──────────────────────────────────────────────────
   The photo resolves out of the blast: 4px → 8 → 14 → 24 → 48 → sharp. */
const STEPS = [4, 7, 12, 20, 34, 56];
export function PixelPortrait({ start, size = 112 }: { start: boolean; size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [sharp, setSharp] = useState(false);

  useEffect(() => {
    if (!start) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setSharp(true);
      return;
    }
    const img = new Image();
    img.src = CONTACT.photo;
    const timers: number[] = [];
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d")!;
      // Cover-crop to a square, top-aligned, like object-position: top.
      const s = Math.min(img.width, img.height);
      STEPS.forEach((step, i) => {
        timers.push(
          window.setTimeout(() => {
            canvas.width = step;
            canvas.height = step;
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(img, (img.width - s) / 2, 0, s, s, 0, 0, step, step);
          }, i * 95),
        );
      });
      timers.push(window.setTimeout(() => setSharp(true), STEPS.length * 95));
    };
    return () => timers.forEach(clearTimeout);
  }, [start]);

  return (
    <div className="relative shrink-0 rounded-[14px] bg-[#080808] p-1.5 shadow-[inset_0_3px_8px_rgba(0,0,0,0.8)]" style={{ width: size + 12, height: size + 12 }}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        width={1}
        height={1}
        className="pixel-portrait absolute left-1.5 top-1.5 rounded-[9px] bg-[#0c0a0a]"
        style={{ width: size, height: size, opacity: sharp ? 0 : 1, transition: "opacity 250ms ease-out" }}
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- void-lint-ignore: photo */}
      <img
        src={CONTACT.photo}
        alt={CONTACT.name}
        width={size}
        height={size}
        className="rounded-[9px] object-cover object-top"
        style={{ width: size, height: size, opacity: sharp ? 1 : 0, transition: "opacity 250ms ease-out" }}
      />
    </div>
  );
}

/* ── Rolling number (transitions.dev 26) ─────────────────────────── */
export function Reel({ value, start, className }: { value: string; start: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef<string | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!start) {
      setReel(el, value.replace(/\d/g, "0"));
      return;
    }
    const from = shown.current ?? value.replace(/\d/g, "0");
    shown.current = value;
    if (from === value) {
      setReel(el, value);
      return;
    }
    return rollReel(el, from, value);
  }, [value, start]);

  return <span ref={ref} className={`t-reel ${className ?? ""}`} role="img" aria-label={value} />;
}

/* ── Things I've done: tilting cards (transitions.dev 19) ────────── */
export function WorkCard({ item }: { item: (typeof CONTACT.work)[number] }) {
  const tiltRef = useRef<HTMLAnchorElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const MAX = 12;

  const reset = () => {
    tiltRef.current?.classList.remove("is-hover");
    const card = cardRef.current;
    if (!card) return;
    card.classList.remove("is-tilting");
    card.style.setProperty("--tilt-rx", "0deg");
    card.style.setProperty("--tilt-ry", "0deg");
  };
  const track = (e: ReactPointerEvent) => {
    const tilt = tiltRef.current, card = cardRef.current;
    if (!tilt || !card || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const r = tilt.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    tilt.classList.add("is-hover");
    card.classList.add("is-tilting");
    card.style.setProperty("--tilt-ry", ((px - 0.5) * MAX).toFixed(2) + "deg");
    card.style.setProperty("--tilt-rx", ((0.5 - py) * MAX).toFixed(2) + "deg");
    card.style.setProperty("--tilt-gx", (px * 100).toFixed(1) + "%");
    card.style.setProperty("--tilt-gy", (py * 100).toFixed(1) + "%");
  };

  return (
    <a
      ref={tiltRef}
      href={item.href}
      target="_blank"
      rel="noopener noreferrer"
      className="t-tilt group block rounded-2xl outline-white/40 outline-offset-4 focus-visible:outline focus-visible:outline-1"
      onPointerMove={track}
      onPointerLeave={(e) => e.pointerType === "mouse" && reset()}
      onPointerUp={reset}
      onPointerCancel={reset}
    >
      <div
        ref={cardRef}
        className="t-tilt-card !rounded-2xl border border-white/[0.07] border-t-white/[0.14] bg-[#141415] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_14px_30px_rgba(0,0,0,0.35)]"
      >
        <div className="flex h-28 items-center justify-center overflow-hidden rounded-xl bg-[#0a0a0a] shadow-[inset_0_2px_8px_rgba(0,0,0,0.7)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- void-lint-ignore: project shots */}
          <img src={item.image} alt="" className="max-h-20 max-w-[70%] rounded-md object-contain" />
        </div>
        <div className="flex items-start justify-between gap-2 px-1.5 pb-1 pt-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-[-0.01em] text-neutral-100">{item.title}</p>
            <p className="mt-0.5 text-[12px] leading-snug text-neutral-500">{item.blurb}</p>
          </div>
          <span className="flex shrink-0 items-center gap-1 font-geist-pixel text-[10px] uppercase tracking-[0.1em] text-neutral-500 transition-colors group-hover:text-[#ffa62b]">
            {item.tag}
            <ArrowUpRight className="size-3" />
          </span>
        </div>
        <div className="t-tilt-glare" />
      </div>
    </a>
  );
}

/* ── Back to the void: implode back home ─────────────────────────── */
export function BackToVoid() {
  const { implode } = useBlast();
  return (
    <a
      href="/"
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        implode("/");
      }}
      className="group inline-flex items-center gap-3 rounded-2xl border border-white/[0.07] border-t-white/[0.14] bg-[#141415] px-4 py-3 text-sm text-neutral-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_12px_28px_rgba(0,0,0,0.35)] outline-white/40 outline-offset-2 transition-colors duration-150 hover:text-white focus-visible:outline focus-visible:outline-1"
    >
      <span className="grid size-7 place-items-center rounded-lg bg-[#080808] shadow-[inset_0_2px_6px_rgba(0,0,0,0.8)]">
        <span className="size-1.5 bg-white transition-transform duration-[250ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[2.2]" />
      </span>
      Back to the void
    </a>
  );
}
