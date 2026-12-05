"use client";

import { useId, useMemo, type CSSProperties, type ElementType, type ReactNode, type RefObject } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";

/* ───────────── palette ───────────── */

export const PASTEL = {
  blush: "#f5bfca",
  lavender: "#d8cbf0",
  peach: "#f8cfae",
  sage: "#c4dfc9",
  butter: "#f6e29b",
  sky: "#c9e0f2",
} as const;
export type Pastel = keyof typeof PASTEL;

const INK = "var(--color-pc-ink, #2e2a33)";
const ROSE = "var(--color-pc-rose, #c2456b)";

/** Small seeded PRNG, so "random" wobbles and tilts are the same on the server and the client. */
export function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Paper grain: SVG noise tinted warm, tiled. Laid under every surface.
const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.4  0 0 0 0 0.33  0 0 0 0 0.25  0 0 0 0.16 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

/* ───────────── surfaces ───────────── */

export type Surface = "paper" | "cream" | "lined" | "graph" | "dotted" | "kraft" | "pastel" | "hatch";

const SURFACES: Record<Surface, { bg: string; layer?: string; size?: string }> = {
  paper: { bg: "var(--color-pc-paper, #fbf6ec)" },
  cream: { bg: "var(--color-pc-note, #fffdf6)" },
  lined: {
    bg: "var(--color-pc-note, #fffdf6)",
    layer: "repeating-linear-gradient(180deg, transparent 0 31px, rgba(59,42,20,0.13) 31px 32px)",
    size: "auto",
  },
  graph: {
    bg: "var(--color-pc-paper, #fbf6ec)",
    layer: "linear-gradient(rgba(100,120,170,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(100,120,170,0.14) 1px, transparent 1px)",
    size: "18px 18px, 18px 18px",
  },
  dotted: {
    bg: "var(--color-pc-paper, #fbf6ec)",
    layer: "radial-gradient(rgba(46,42,51,0.18) 1px, transparent 1.3px)",
    size: "20px 20px",
  },
  kraft: { bg: "var(--color-pc-kraft, #d2b48c)" },
  pastel: { bg: PASTEL.butter }, // tint replaces this
  hatch: {
    bg: "var(--color-pc-paper-2, #f4ecdd)",
    layer: "repeating-linear-gradient(-45deg, rgba(46,42,51,0.07) 0 1px, transparent 1px 6px)",
    size: "auto",
  },
};

/* ───────────── washi tape ───────────── */

export type TapeColor = Pastel | "plain" | "kraft" | "gingham" | "grid";

const TAPES: Record<TapeColor, string> = {
  blush: "repeating-linear-gradient(90deg, rgba(245,191,202,0.82) 0 8px, rgba(249,212,219,0.82) 8px 16px)",
  lavender: "radial-gradient(rgba(255,255,255,0.75) 1.3px, transparent 1.6px) 0 0/9px 9px, rgba(216,203,240,0.85)",
  sage: "repeating-linear-gradient(-45deg, rgba(196,223,201,0.85) 0 5px, rgba(220,236,223,0.85) 5px 10px)",
  butter: "linear-gradient(rgba(255,255,255,0.35) 0 50%, transparent 50%) 0 0/100% 6px, rgba(246,226,155,0.85)",
  peach: "rgba(248,207,174,0.85)",
  sky: "repeating-linear-gradient(90deg, rgba(201,224,242,0.85) 0 3px, rgba(225,238,248,0.85) 3px 9px)",
  plain: "rgba(230,220,190,0.78)",
  kraft: "rgba(196,160,112,0.8)",
  gingham:
    "linear-gradient(90deg, rgba(245,191,202,0.55) 50%, transparent 50%) 0 0/10px 10px, linear-gradient(rgba(245,191,202,0.55) 50%, rgba(255,250,240,0.7) 50%) 0 0/10px 10px",
  grid: "linear-gradient(rgba(46,42,51,0.12) 1px, transparent 1px) 0 0/7px 7px, linear-gradient(90deg, rgba(46,42,51,0.12) 1px, transparent 1px) 0 0/7px 7px, rgba(255,250,240,0.85)",
};

// zigzag torn ends, straight top and bottom edges
const TAPE_CLIP =
  "polygon(0 0, 100% 0, 97% 12%, 100% 25%, 97% 38%, 100% 50%, 97% 62%, 100% 75%, 97% 88%, 100% 100%, 0 100%, 3% 88%, 0 75%, 3% 62%, 0 50%, 3% 38%, 0 25%, 3% 12%)";

export function Tape({
  color = "plain",
  width = 96,
  rotate = -4,
  className = "",
  style,
}: {
  color?: TapeColor;
  width?: number;
  rotate?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute z-20 block h-[26px] ${className}`}
      style={{
        width,
        background: TAPES[color],
        transform: `rotate(${rotate}deg)`,
        clipPath: TAPE_CLIP,
        filter: "drop-shadow(0 1px 1px rgba(60,40,20,0.12))",
        ...style,
      }}
    />
  );
}

export type TapePlacement = "none" | "top" | "corners" | "top-left" | "top-right" | "left" | "all-corners" | "bottom";

function TapeSet({ placement, color }: { placement: TapePlacement; color: TapeColor }) {
  const tl = <Tape color={color} width={84} rotate={-42} className="-left-[22px] top-[6px]" />;
  const tr = <Tape color={color} width={84} rotate={42} className="-right-[22px] top-[6px]" />;
  const bl = <Tape color={color} width={84} rotate={42} className="-left-[22px] bottom-[6px]" />;
  const br = <Tape color={color} width={84} rotate={-42} className="-right-[22px] bottom-[6px]" />;
  switch (placement) {
    case "top":
      return <Tape color={color} width={104} rotate={-2.5} className="-top-[13px] left-1/2 -ml-[52px]" />;
    case "bottom":
      return <Tape color={color} width={104} rotate={2} className="-bottom-[13px] left-1/2 -ml-[52px]" />;
    case "corners":
      return <>{tl}{tr}</>;
    case "all-corners":
      return <>{tl}{tr}{bl}{br}</>;
    case "top-left":
    case "left":
      return tl;
    case "top-right":
      return tr;
    default:
      return null;
  }
}

/* ───────────── rough pencil border ───────────── */

function roughRect(seed: number, wobble: number) {
  const r = seeded(seed);
  const j = () => (r() - 0.5) * wobble;
  const pts: [number, number][] = [];
  const n = 6;
  for (let i = 0; i <= n; i++) pts.push([(i / n) * 100 + j(), 0.6 + j()]);
  for (let i = 1; i <= n; i++) pts.push([99.4 + j(), (i / n) * 100 + j()]);
  for (let i = n - 1; i >= 0; i--) pts.push([(i / n) * 100 + j(), 99.4 + j()]);
  for (let i = n - 1; i >= 1; i--) pts.push([0.6 + j(), (i / n) * 100 + j()]);
  return "M" + pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(" L") + " Z";
}

export function RoughBorder({ seed = 1, double = true, color = INK, opacity = 0.55 }: { seed?: number; double?: boolean; color?: string; opacity?: number }) {
  const a = useMemo(() => roughRect(seed, 0.6), [seed]);
  const b = useMemo(() => roughRect(seed + 101, 0.9), [seed]);
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
      <path d={a} fill="none" stroke={color} strokeOpacity={opacity} strokeWidth={1.3} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      {double && <path d={b} fill="none" stroke={color} strokeOpacity={opacity * 0.45} strokeWidth={0.9} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />}
    </svg>
  );
}

/* ───────────── little extras ───────────── */

function Paperclip() {
  return (
    <svg aria-hidden viewBox="0 0 24 60" className="pointer-events-none absolute -top-5 left-6 z-30 h-[56px] w-[22px] -rotate-6">
      <path
        d="M8 40 V12 a5 5 0 0 1 10 0 V46 a8 8 0 0 1 -16 0 V16"
        fill="none"
        stroke="#8a8590"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function Holes() {
  return (
    <div aria-hidden className="pointer-events-none absolute bottom-6 left-3 top-6 z-20 flex flex-col justify-around">
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className="block h-3.5 w-3.5 rounded-full shadow-[inset_0_1.5px_2px_rgba(0,0,0,0.25)]" style={{ background: "var(--color-pc-desk, #efe6d6)" }} />
      ))}
    </div>
  );
}

/* ───────────── the broad component: one sheet, many looks ───────────── */

export type PaperProps = {
  children?: ReactNode;
  /** What the sheet is made of. */
  surface?: Surface;
  /** Pastel (or any CSS colour) for surface="pastel". */
  tint?: Pastel | (string & {});
  /** Where the washi tape goes. */
  tape?: TapePlacement;
  tapeColor?: TapeColor;
  /** Pencil outline: double (default), single, a stitched dashed line, or none. */
  border?: "rough" | "rough-single" | "stitched" | "none";
  /** Degrees. Small numbers (−2 … 2) look natural. */
  tilt?: number;
  /** Straighten (and lift a little) on hover. */
  hoverStraighten?: boolean;
  shadow?: "soft" | "lifted" | "flat";
  /** Fold the bottom-right corner over. */
  dogEar?: boolean;
  /** A paperclip on the top edge. */
  clip?: boolean;
  /** Red margin line, for lined notebook paper. */
  marginLine?: boolean;
  /** Punched binder holes down the left edge. */
  holes?: boolean;
  /** Changes the wobble of the pencil border. */
  seed?: number;
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
};

// drop-shadow (not box-shadow) so the shadow follows a dog-eared outline
const SHADOWS = {
  soft: "drop-shadow(0 1px 1px rgba(0,0,0,0.12)) drop-shadow(0 12px 12px rgba(60,40,20,0.2))",
  lifted: "drop-shadow(0 2px 2px rgba(0,0,0,0.1)) drop-shadow(0 20px 18px rgba(60,40,20,0.28))",
  flat: "drop-shadow(0 1px 0 rgba(0,0,0,0.08))",
};

export function Paper({
  children,
  surface = "paper",
  tint = "butter",
  tape = "top",
  tapeColor = "plain",
  border = "rough",
  tilt = 0,
  hoverStraighten = false,
  shadow = "soft",
  dogEar = false,
  clip = false,
  marginLine = false,
  holes = false,
  seed = 7,
  as: Tag = "div",
  className = "",
  style,
}: PaperProps) {
  const s = SURFACES[surface];
  const bg = surface === "pastel" ? (PASTEL[tint as Pastel] ?? tint) : s.bg;
  const layers = [s.layer, GRAIN].filter(Boolean).join(", ");
  const sizes = [s.size, "180px 180px"].filter(Boolean).join(", ");
  const fold = 26;

  return (
    <Tag
      className={`relative rounded-[3px] text-[color:var(--color-pc-ink,#2e2a33)] transition-[rotate,translate] duration-300 ease-out rotate-(--pc-tilt) ${
        hoverStraighten ? "hover:-translate-y-1 hover:rotate-0" : ""
      } ${className}`}
      style={
        {
          "--pc-tilt": `${tilt}deg`,
          ...style,
        } as CSSProperties
      }
    >
      {/* the sheet itself. Only this layer is cut for a dog-ear, so tape and clips outside it stay whole. */}
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ filter: SHADOWS[shadow] }}>
        <span
          className="absolute inset-0 rounded-[3px]"
          style={{
            backgroundColor: bg,
            backgroundImage: layers,
            backgroundSize: sizes,
            clipPath: dogEar ? `polygon(0 0, 100% 0, 100% calc(100% - ${fold}px), calc(100% - ${fold}px) 100%, 0 100%)` : undefined,
          }}
        >
          {border === "rough" && <RoughBorder seed={seed} />}
          {border === "rough-single" && <RoughBorder seed={seed} double={false} />}
        </span>
      </span>
      {border === "stitched" && (
        <span aria-hidden className="pointer-events-none absolute inset-[7px] rounded-[2px] border-[1.5px] border-dashed" style={{ borderColor: "rgba(46,42,51,0.3)" }} />
      )}
      {marginLine && <span aria-hidden className="pointer-events-none absolute bottom-0 left-10 top-0 w-px" style={{ background: ROSE, opacity: 0.35 }} />}
      {holes && <Holes />}
      {clip && <Paperclip />}
      <TapeSet placement={tape} color={tapeColor} />
      {dogEar && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-0 right-0 z-20"
          style={{
            width: fold,
            height: fold,
            background: "linear-gradient(135deg, rgba(0,0,0,0.04), rgba(0,0,0,0.14)), var(--color-pc-paper-2, #f4ecdd)",
            clipPath: "polygon(0 0, 100% 0, 0 100%)",
            boxShadow: "inset 0 0 0 1px rgba(46,42,51,0.25)",
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </Tag>
  );
}

/* ───────────── small pieces that go on paper ───────────── */

/** A highlighter swipe that draws itself in under a word. Put it inside a `relative` span. */
export function Highlight({ color = "blush", seed = 3, className = "-inset-x-1.5 top-[52%] bottom-[4%]" }: { color?: Pastel; seed?: number; className?: string }) {
  const tilt = (seeded(seed)() - 0.5) * 3;
  const hex = PASTEL[color];
  const reduce = useReducedMotion();
  return (
    <motion.span
      aria-hidden
      className={`pointer-events-none absolute block origin-left ${className}`}
      initial={reduce ? false : { scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.55, ease: [0.65, 0, 0.35, 1], delay: 0.15 }}
      style={{
        background: `linear-gradient(180deg, ${hex}c0, ${hex}ee 40%, ${hex}d0)`,
        borderRadius: "3px 8px 4px 10px",
        clipPath: "polygon(1% 12%, 99% 0, 100% 88%, 0 100%)",
        rotate: tilt,
        mixBlendMode: "multiply",
      }}
    />
  );
}

/** A die-cut sticker chip: thick white border, soft shadow. */
export function Sticker({ children, tint = "#fffdf8", tilt = 0, className = "" }: { children: ReactNode; tint?: string; tilt?: number; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border-[3px] border-white px-3 py-1 text-[13px] font-medium shadow-[0_1px_0_rgba(0,0,0,0.06),0_4px_10px_-3px_rgba(60,40,20,0.35)] ${className}`}
      style={{ background: PASTEL[tint as Pastel] ?? tint, color: INK, transform: tilt ? `rotate(${tilt}deg)` : undefined }}
    >
      {children}
    </span>
  );
}

/** A hand-drawn divider line. */
export function PencilRule({ seed = 5, className = "" }: { seed?: number; className?: string }) {
  const r = seeded(seed);
  const pts = Array.from({ length: 9 }, (_, i) => `${(i / 8) * 100} ${1.5 + (r() - 0.5) * 1.6}`);
  return (
    <svg aria-hidden viewBox="0 0 100 3" preserveAspectRatio="none" className={`h-2 w-full ${className}`}>
      <path d={"M" + pts.join(" L")} fill="none" stroke="currentColor" strokeOpacity={0.35} strokeWidth={1.2} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </svg>
  );
}

/** A torn paper edge, for the top or bottom of a band. Colour comes from `currentColor`. */
export function TornEdge({ seed = 11, flip = false, className = "" }: { seed?: number; flip?: boolean; className?: string }) {
  const r = seeded(seed);
  let d = "M0 0 L0 8";
  for (let x = 0; x <= 100; x += 2.5) d += ` L${x} ${6 + r() * 6}`;
  d += " L100 0 Z";
  return (
    <svg aria-hidden viewBox="0 0 100 14" preserveAspectRatio="none" className={`block h-4 w-full ${flip ? "rotate-180" : ""} ${className}`}>
      <path d={d} fill="currentColor" />
    </svg>
  );
}

/* ───────────── extra: ink-wash scroll progress ───────────── */

/**
 * Scroll progress as a watercolour wash along the top edge of the screen. The pigment shifts
 * blush → lavender → peach → sage → butter down the page, the edge bleeds, and a darker bloom
 * pools where the brush is. Mount it once, in the root layout.
 *
 * Pass `container` to track a scrolling element instead of the page; the strip is then
 * `absolute`, so put it in a `relative` wrapper around that element.
 */
export function InkWashProgress({ container }: { container?: RefObject<HTMLElement | null> } = {}) {
  const { scrollYProgress } = useScroll(
    // layoutEffect off: the strip usually renders before its scroll box, so the ref isn't attached yet in a layout effect
    container ? { container: container as RefObject<HTMLElement>, layoutEffect: false } : undefined
  );
  const filterId = `pc-wash-edge-${useId().replace(/:/g, "")}`;
  const p = useSpring(scrollYProgress, { stiffness: 110, damping: 24, mass: 0.5 });
  const clipPath = useTransform(p, (v) => `inset(0 ${(1 - v) * 100}% 0 0)`);
  const left = useTransform(p, (v) => `${v * 100}%`);
  const bloom = useTransform(p, [0, 0.01, 0.995, 1], [0, 1, 1, 0]);
  const fade = "linear-gradient(to bottom, rgba(0,0,0,0.5), rgba(0,0,0,0.62) 55%, #000 78%, transparent)";

  return (
    <>
      <svg aria-hidden width="0" height="0" className="absolute">
        <filter id={filterId} x="-2%" y="-60%" width="104%" height="220%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.16" numOctaves="2" seed="4" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="9" xChannelSelector="R" yChannelSelector="G" />
          <feGaussianBlur stdDeviation="0.5" />
        </filter>
      </svg>
      <div aria-hidden className={`pointer-events-none ${container ? "absolute" : "fixed"} inset-x-0 top-0 z-[60] h-[22px]`} style={{ filter: `url(#${filterId})` }}>
        <motion.div
          className="absolute inset-x-0 top-0 h-[12px]"
          style={{
            clipPath,
            background: "linear-gradient(90deg, #eea3b4, #c3aee8 28%, #f2b48a 52%, #a6d0ae 76%, #eecf62)",
            maskImage: fade,
            WebkitMaskImage: fade,
            opacity: 0.85,
          }}
        />
        <motion.span
          className="absolute top-0 h-[16px] w-[34px] -translate-x-[70%] rounded-[50%]"
          style={{ left, opacity: bloom, background: "radial-gradient(closest-side, rgba(194,69,107,0.28), rgba(194,69,107,0.12) 60%, transparent)" }}
        />
      </div>
    </>
  );
}
