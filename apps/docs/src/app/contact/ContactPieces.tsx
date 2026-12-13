"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { AudioWave01Icon, FigmaIcon, FramerIcon, ReactIcon, TailwindcssIcon, ThreeDViewIcon, TypescriptIcon } from "@hugeicons/core-free-icons";
import { NextjsPlain } from "devicons-react";
import { useBlast } from "@/components/site/blast/BlastProvider";
import { CONTACT } from "./contact.config";
import { rollReel, setReel } from "./reel";

/* ── Inspiration marquee ─────────────────────────────────────────────
   One row of names drifting by. Chips never change size (a growing chip used to
   push a different name under the cursor); the note shows in a caption below,
   swapped in with the transitions.dev text-swap motion. Hovering pauses the row. */
export function InspirationMarquee() {
  const people = CONTACT.inspirations;
  const [active, setActive] = useState<(typeof people)[number] | null>(null);

  return (
    <section aria-labelledby="inspired-by" className="space-y-3">
      <p id="inspired-by" className="px-1 font-geist-pixel text-[11px] uppercase tracking-[0.14em] text-neutral-500">
        People who made me do this
      </p>
      <div
        className="contact-marquee"
        // Keep the drift speed steady however many names there are (~5s per name).
        style={{ ["--marquee-dur" as string]: `${people.length * 5}s` }}
        onMouseLeave={() => setActive(null)}
      >
        {/* Two identical tracks side by side make the loop seamless; the second is hidden from AT. */}
        {[0, 1].map((copy) => (
          <ul key={copy} className="contact-marquee-track" aria-hidden={copy === 1 || undefined}>
            {people.map((p) => (
              <li key={p.name}>
                {p.href ? (
                  <a
                    href={p.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={copy === 1 ? -1 : undefined}
                    className="contact-chip"
                    onMouseEnter={() => setActive(p)}
                    onFocus={() => setActive(p)}
                    onBlur={() => setActive(null)}
                  >
                    <span className="contact-chip-pixel" aria-hidden="true" />
                    {p.name}
                  </a>
                ) : (
                  // No link yet: same chip, focusable so keyboard users still get the note.
                  <span
                    tabIndex={copy === 1 ? -1 : 0}
                    className="contact-chip"
                    onMouseEnter={() => setActive(p)}
                    onFocus={() => setActive(p)}
                    onBlur={() => setActive(null)}
                  >
                    <span className="contact-chip-pixel" aria-hidden="true" />
                    {p.name}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ))}
      </div>
      <p className="h-5 px-1 text-center text-[13px] text-neutral-500" aria-live="polite">
        <span key={active?.name ?? "idle"} className="contact-caption inline-block">
          {active ? (
            <>
              <span className="text-neutral-200">{active.name}</span> · {active.note}
            </>
          ) : null}
        </span>
      </p>
    </section>
  );
}

/* ── Photo shuffle ───────────────────────────────────────────────────
   Three photos stacked in one spot. Every few seconds (or on click) the front
   one flicks out to the side and slides in at the back of the deck. */
const SLOTS = [
  "translate(0px, 0px) rotate(-2deg) scale(1)",
  "translate(14px, -10px) rotate(5deg) scale(0.95)",
  "translate(-14px, -18px) rotate(-8deg) scale(0.9)",
];
const FLICK = "translate(78%, -6%) rotate(16deg) scale(1)";

export function PhotoShuffle({ start }: { start: boolean }) {
  const photos = CONTACT.photos;
  const [order, setOrder] = useState(() => photos.map((_, i) => i));
  const [flicking, setFlicking] = useState(false);
  const hover = useRef(false);

  const shuffle = () => {
    if (flicking) return;
    setFlicking(true);
    // Out (fast) then to the back of the deck.
    setTimeout(() => {
      setOrder((o) => [...o.slice(1), o[0]]);
      setFlicking(false);
    }, 260);
  };

  useEffect(() => {
    if (!start || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => !hover.current && shuffle(), 2800);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start]);

  return (
    <button
      type="button"
      onClick={shuffle}
      onMouseEnter={() => (hover.current = true)}
      onMouseLeave={() => (hover.current = false)}
      aria-label="Shuffle photos"
      className="photo-shuffle relative mx-auto block aspect-[4/5] w-[min(260px,70vw)] outline-none focus-visible:ring-2 focus-visible:ring-white/60 rounded-3xl"
    >
      {photos.map((src, i) => {
        const slot = order.indexOf(i);
        const front = slot === 0;
        return (
          <span
            key={i}
            className="photo-shuffle-card"
            style={{
              transform: front && flicking ? FLICK : SLOTS[Math.min(slot, SLOTS.length - 1)],
              zIndex: front && flicking ? 10 : photos.length - slot,
              transitionDuration: front && flicking ? "260ms" : "500ms",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- void-lint-ignore: photo */}
            <img src={src} alt={front ? CONTACT.name : ""} draggable={false} className="h-full w-full rounded-[14px] object-cover object-top" />
          </span>
        );
      })}
    </button>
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

/* ── Built with: cartridges in a slot ────────────────────────────────
   Each tool is a pixel cartridge standing in a console slot. Hover, focus or
   tap one and it pulls up out of the slot; the caption says what I use it for. */
export function BuiltWith() {
  const stack = CONTACT.stack;
  const [active, setActive] = useState<number | null>(null);
  const current = active == null ? null : stack[active];

  return (
    <section aria-labelledby="built-with" className="mx-auto w-full max-w-[380px]">
      <p id="built-with" className="-mb-2 px-[14px] text-left font-geist-pixel text-[11px] uppercase tracking-[0.14em] text-neutral-500">
        Built with
      </p>
      <div className="cart-console" onMouseLeave={() => setActive(null)}>
        <div className="cart-row">
          {stack.map((t, i) => (
            <button
              key={t.tag}
              type="button"
              className="cart"
              data-active={active === i || undefined}
              style={{ ["--cart-color" as string]: t.color }}
              aria-label={`${t.name}: ${t.use}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onClick={() => setActive((a) => (a === i ? null : i))}
            >
              <span className="cart-icon" aria-hidden="true">
                <StackIcon tag={t.tag} />
              </span>
            </button>
          ))}
        </div>
        <div className="cart-slot" aria-hidden="true" />
      </div>
      <p className="mt-3 h-10 px-2 text-center text-[13px] leading-snug text-neutral-500" aria-live="polite">
        <span key={current?.tag ?? "idle"} className="contact-caption inline-block">
          {current ? (
            <>
              <span className="text-neutral-100">{current.name}</span> · {current.use}
            </>
          ) : (
            "Pull a cartridge"
          )}
        </span>
      </p>
    </section>
  );
}

/* ── Name: pixel-pop letters ─────────────────────────────────────────
   Each letter is its own block. Idle: every few seconds a wave runs through
   the name and each letter steps through the palette with a hard pixel drop
   shadow, then settles to white. Hover: the letter under the cursor pops up
   hot and its neighbours warm with a falloff; leaving lets them spring back. */
export function SweepName({ children }: { children: string }) {
  const [hot, setHot] = useState<number | null>(null);
  const letters = [...children];

  return (
    <span className="pixel-name" aria-label={children} data-hover={hot != null || undefined} onPointerLeave={() => setHot(null)}>
      {letters.map((ch, i) => {
        const dist = hot == null ? 99 : Math.abs(i - hot);
        const heat = dist === 0 ? 3 : dist === 1 ? 2 : dist === 2 ? 1 : 0;
        return (
          <span
            key={i}
            aria-hidden="true"
            className="pixel-letter"
            data-heat={heat || undefined}
            style={{ ["--i" as string]: i }}
            onPointerEnter={() => ch !== " " && setHot(i)}
          >
            {ch === " " ? "\u00a0" : ch}
          </span>
        );
      })}
    </span>
  );
}

const STACK_ICONS: Record<string, IconSvgElement> = {
  REACT: ReactIcon,
  TS: TypescriptIcon,
  TW: TailwindcssIcon,
  MOTION: FramerIcon,
  THREE: ThreeDViewIcon,
  AUDIO: AudioWave01Icon,
  FIGMA: FigmaIcon,
};
function StackIcon({ tag }: { tag: string }) {
  // Hugeicons has no Next.js mark, so that one comes from devicons, drawn in currentColor.
  if (tag === "NEXT") return <NextjsPlain size="20px" color="currentColor" />;
  const icon = STACK_ICONS[tag];
  return icon ? <HugeiconsIcon icon={icon} size={20} strokeWidth={1.6} /> : null;
}
