"use client";

import { startTransition, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { motion, useInView } from "framer-motion";
import { PreviewCard } from "@ui/primitives/PreviewCard";
import { RoughArrow } from "@ui/animated/roughly/RoughArrow";
import { RoughBracket } from "@ui/animated/roughly/RoughBracket";
import { PresentationRenderer } from "@/components/presentation/PresentationRenderer";
import { FitToFrame } from "@/components/site/FitToFrame";
import type { ResolvedTile, ShowcaseHint, ShowcaseSize } from "./showcase";

// Spans kick in from `sm` (tall/lg) and `lg` (full); on phones every card is one column wide.
const SIZE_SPANS: Record<ShowcaseSize, string> = {
  sm: "",
  wide: "sm:col-span-2",
  tall: "row-span-2",
  lg: "sm:col-span-2 row-span-2",
  full: "sm:col-span-2 lg:col-span-3",
};

const HINT_INK = "#a3a3a3"; // void-lint-ignore: pencil grey for the hand-drawn hints

const HINT_FONT_SIZE = 22;
const HINT_DELAY = 500; // ms before the arrow starts drawing
const HINT_DRAW = 800; // ms the arrow takes to draw

/**
 * Where RoughArrow puts the arrow's tail, relative to the top-left of a 4×4 target, for the
 * placements the gallery uses. Mirrors RoughArrow's own geometry (length 65·size, gap 8·size).
 */
function tailOf(placement: ShowcaseHint["placement"], size: number) {
  const T = 4;
  const D = 65 * size;
  const gap = 8 * size;
  switch (placement) {
    case "top-right":
      return { x: T + D * 0.75, y: -gap - D };
    case "top-left":
      return { x: -D * 0.75, y: -gap - D };
    case "bottom-left":
      return { x: -D * 0.75, y: T + gap + D };
    case "left":
      return { x: -gap - D, y: T / 2 - D * 0.3 };
    case "right":
      return { x: T + gap + D, y: T / 2 - D * 0.3 };
    default:
      return { x: T + D * 0.75, y: T + gap + D };
  }
}

/** Ink box of a letter in the hint font: its centre (from the pen start) and its top and bottom (from the line box top). */
function measureGlyph(el: HTMLElement, char: string) {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return null;
  const style = getComputedStyle(el);
  ctx.font = `${style.fontWeight} ${HINT_FONT_SIZE}px ${style.fontFamily}`;
  const m = ctx.measureText(char);
  // leading-none: the line box is one font-size tall, the font's ascent+descent centred in it.
  const baseline = (HINT_FONT_SIZE - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
  return {
    centre: (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
    top: baseline - m.actualBoundingBoxAscent,
    bottom: baseline + m.actualBoundingBoxDescent,
  };
}

/**
 * The handwritten note. The middle of its first letter's ink sits on (x, y): its top edge for a
 * note under the point, its bottom edge for one `above` it, so the arrow's tail meets the letter.
 */
function HintLabel({ label, x, y, above, delay }: { label: string; x: number; y: number; above: boolean; delay: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [glyph, setGlyph] = useState<{ centre: number; top: number; bottom: number } | null>(null);
  useEffect(() => {
    const measure = () => ref.current && setGlyph(measureGlyph(ref.current, label.charAt(0)));
    measure();
    document.fonts?.ready.then(measure).catch(() => {});
  }, [label]);
  return (
    <span
      ref={ref}
      className="absolute whitespace-nowrap font-caveat leading-none"
      style={{
        left: x - (glyph?.centre ?? 5),
        top: y - (above ? glyph?.bottom ?? 18 : glyph?.top ?? 3),
        color: HINT_INK,
        fontSize: HINT_FONT_SIZE,
        visibility: glyph ? undefined : "hidden",
      }}
    >
      <motion.span
        className="block"
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, delay: delay / 1000, ease: [0.16, 1, 0.3, 1] }}
      >
        {label}
      </motion.span>
    </span>
  );
}

/** A small hand-drawn arrow pointing at a spot in the well, with a note at its tail. */
function Hint({ hint }: { hint: ShowcaseHint }) {
  const size = hint.size ?? 0.75;
  const position = { left: `${hint.at.x}%`, top: `${hint.at.y}%` };

  // Text only: the note sits on the anchor point itself.
  if (hint.arrow === false) {
    return (
      <div className="pointer-events-none absolute z-20" style={position}>
        <HintLabel label={hint.label} x={0} y={0} above={false} delay={HINT_DELAY} />
      </div>
    );
  }

  const tail = tailOf(hint.placement, size);
  const above = hint.labelAbove ?? hint.placement.startsWith("top");
  const gap = 3 + (hint.labelGap ?? 0);
  return (
    <div className="pointer-events-none absolute z-20" style={position}>
      <RoughArrow
        placement={hint.placement}
        size={size}
        bend={hint.bend ?? 0.4}
        color={HINT_INK}
        strokeWidth={1.6}
        animationDelay={HINT_DELAY}
        animationDuration={HINT_DRAW}
        className="!block size-1"
      >
        <span className="block size-1" />
      </RoughArrow>
      <HintLabel
        label={hint.label}
        x={tail.x}
        y={above ? tail.y - gap : tail.y + gap}
        above={above}
        delay={HINT_DELAY + HINT_DRAW * 0.7}
      />
    </div>
  );
}

/** A curly bracket hugging the card's right edge, with a handwritten note in the page margin. */
function MarginNote({ note, href }: { note: string; href: string }) {
  return (
    // Only where the margin is wide enough to hold it.
    <div className="absolute left-full top-1/2 ml-3 hidden h-[min(210px,calc(100%-48px))] -translate-y-1/2 min-[1400px]:block">
      <RoughBracket side="left" color={HINT_INK} strokeWidth={1.6} bracketPadding={12} animationDelay={400} className="h-full" textClassName="flex h-full items-center">
        <Link
          href={href}
          className="block w-[120px] font-caveat text-[22px] leading-[1.05] text-neutral-400 transition-colors hover:text-neutral-200"
        >
          {note}
        </Link>
      </RoughBracket>
    </div>
  );
}

function TileBody({ tile }: { tile: ResolvedTile }) {
  const demo = <PresentationRenderer entry={tile.entry} liveProps={tile.props ?? {}} hideIntro mode="gallery" />;
  switch (tile.fit ?? "scale") {
    case "fill":
      // The transform makes this the containing block for `position: fixed` canvases, so a
      // full-screen background stays inside its well.
      return <div className="absolute inset-0 overflow-hidden [transform:translateZ(0)]">{demo}</div>;
    case "scroll":
      return (
        <div className="absolute inset-0 flex justify-center overflow-y-auto py-6 [scrollbar-width:thin]">
          {demo}
        </div>
      );
    case "native":
      return <div className="flex h-full w-full items-center justify-center overflow-hidden">{demo}</div>;
    default:
      // `hintRoom` keeps a strip clear under the demo for its annotation.
      return tile.hintRoom ? (
        <div className="absolute inset-0" style={{ paddingBottom: tile.hintRoom }}>
          <FitToFrame>{demo}</FitToFrame>
        </div>
      ) : (
        <FitToFrame>{demo}</FitToFrame>
      );
  }
}

/**
 * A gallery card that renders its component live, so hovers, clicks and drags all reach it.
 * Scaled and canvas tiles unmount when far off screen to keep WebGL contexts bounded; the big
 * interactive ones stay mounted once seen, so a chat or a written page survives a scroll away.
 *
 * Mounting is the expensive part, so it starts well before a tile scrolls in (600px), runs in
 * idle time as an interruptible transition so it never blocks a scroll frame, and only undoes
 * itself once the tile is far away (1600px), so scrolling back and forth doesn't remount.
 */
export function LiveTile({ tile, index, children }: { tile: ResolvedTile; index: number; children?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const keepAlive = tile.fit === "native" || tile.fit === "scroll";
  const near = useInView(ref, { margin: "600px 0px" });
  const inRange = useInView(ref, { margin: "1600px 0px" });
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (near && !mounted) {
      const mount = () => startTransition(() => setMounted(true));
      if (typeof window.requestIdleCallback === "function") {
        const id = window.requestIdleCallback(mount, { timeout: 400 });
        return () => window.cancelIdleCallback(id);
      }
      const id = window.setTimeout(mount, 16);
      return () => window.clearTimeout(id);
    }
    if (!inRange && mounted && !keepAlive) setMounted(false);
    return undefined;
  }, [near, inRange, mounted, keepAlive]);
  const shown = useInView(ref, { once: true, margin: "0px 0px -60px 0px" });
  const rows = tile.size === "full" ? tile.rows ?? 2 : undefined;

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={shown ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
      transition={{ duration: 0.35, delay: (index % 3) * 0.05, ease: [0.25, 1, 0.5, 1] }}
      className={`relative h-full ${SIZE_SPANS[tile.size]}`}
      style={rows ? { gridRow: `span ${rows} / span ${rows}` } : undefined}
    >
      <PreviewCard title={tile.entry.name} padded={false} lift={false} showArrow={false} className="font-poppins">
        {mounted && (children ?? <TileBody tile={tile} />)}
        {mounted && tile.hint && <Hint hint={tile.hint} />}
      </PreviewCard>
      {tile.note && <MarginNote note={tile.note} href={`/present/${tile.entry.category}/${tile.entry.slug}`} />}
      {/* Only the title row links out, so the well stays fully interactive. */}
      <Link
        href={`/present/${tile.entry.category}/${tile.entry.slug}`}
        className="group/open absolute inset-x-0 bottom-0 flex h-12 items-center justify-end rounded-b-[30px] px-6 font-poppins text-xs text-white/35 transition-colors hover:text-white/80"
        aria-label={`Open ${tile.entry.name}`}
      >
        Open
        <span className="ml-1 transition-transform group-hover/open:translate-x-0.5">↗</span>
      </Link>
    </motion.div>
  );
}
