"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { cn } from "../lib/utils";

// A two-sided laminated ID card. The front is a green "Portfolio ID Card" with a script signature
// name, typewriter details, a taped photo over a starburst, a holographic seal and a pen signature;
// the back is covered in stickers (round vinyl ones, die-cut comic lettering, a pixel-art pack)
// over a Spotify code. The card body is lit from the top left, with a printed inner border and fine
// film grain.
// The card tilts toward the pointer in 3D and springs back when the pointer leaves; a glare follows
// the pointer across the laminate (a soft radial hotspot plus a diagonal gloss band). Click, Enter
// or Space flips it. The lanyard slot is a real hole: whatever sits behind the card shows through.
// Laid out at 900×568 and scaled down to fit its container. Under reduced motion there is no tilt
// and the flip is a plain crossfade.

export interface PortfolioIdCardProps {
  className?: string;
  /** Front headline. */
  title?: string;
  /** Typewriter line above the name. */
  greeting?: string;
  /** Script name. */
  name?: string;
  birthday?: string;
  /** Position lines; a newline or a literal `\n` breaks the line. */
  position?: string;
  expiry?: string;
  photoSrc?: string;
  photoAlt?: string;
  /** Pen signature under the photo (a transparent PNG). Empty hides it. */
  signatureSrc?: string;
  /** Text on the holographic seal; a newline breaks the line. Empty hides the seal. */
  seal?: string;
  /** Back: line in the top-right corner. */
  quote?: string;
  /** Back: the chess-knight sticker image. */
  knightSrc?: string;
  /** Back: the cartoon-portrait sticker image. */
  cartoonSrc?: string;
  /** Back: the die-cut pixel-art sticker image. */
  packSrc?: string;
  /** Spotify code bar heights in px (max 84), left to right. */
  spotifyBars?: number[];
  /** Card body colour; the light and deep shades of its gradient are mixed from it. */
  cardColor?: string;
  /** Largest tilt in degrees, at the card's edges. */
  maxTilt?: number;
  /** Show the pointer-tracking glare. */
  shine?: boolean;
  /** Widest the card (with its margin for stickers and tilt) is drawn, in px. It shrinks to fit
   *  narrower containers; 996 draws the card at the design's full 900×568. */
  maxWidth?: number;
  /** Controlled flip state. */
  flipped?: boolean;
  defaultFlipped?: boolean;
  onFlippedChange?: (flipped: boolean) => void;
}

const CARD_W = 900;
const CARD_H = 568;
const RADIUS = 36;
// Room around the card for the tilt and the stickers' shadows.
const PAD = 48;
const STAGE_W = CARD_W + PAD * 2;
const STAGE_H = CARD_H + PAD * 2;

const CREAM = "#f4f0e3"; // void-lint-ignore: cream print on the green card, from the design
const PAPER = "#fbf9f2"; // void-lint-ignore: sticker paper rims
const GREEN = "#15643f"; // void-lint-ignore: card body, from the design
const DOODLE = "#0a2b1b"; // void-lint-ignore: pen doodle on the back
const INK = "#141414"; // void-lint-ignore: sticker ink

const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Unbounded:wght@900&family=Courier+Prime:wght@400;700&family=Pinyon+Script&family=Bangers&family=IM+Fell+English:ital@1&family=Tiro+Devanagari+Hindi&display=swap";

const FONT = {
  display: "'Unbounded', 'Archivo Black', sans-serif",
  mono: "'Courier Prime', 'Courier New', monospace",
  script: "'Pinyon Script', cursive",
  comic: "'Bangers', Impact, sans-serif",
  fell: "'IM Fell English', Georgia, serif",
  deva: "'Tiro Devanagari Hindi', 'Noto Serif Devanagari', serif",
};

const BURST_POINTS =
  "150.0,0.0 162.1,89.2 207.4,11.4 184.4,98.4 256.1,43.9 201.6,115.6 288.6,92.6 210.8,137.9 300.0,150.0 210.8,162.1 288.6,207.4 201.6,184.4 256.1,256.1 184.4,201.6 207.4,288.6 162.1,210.8 150.0,300.0 137.9,210.8 92.6,288.6 115.6,201.6 43.9,256.1 98.4,184.4 11.4,207.4 89.2,162.1 0.0,150.0 89.2,137.9 11.4,92.6 98.4,115.6 43.9,43.9 115.6,98.4 92.6,11.4 137.9,89.2";

const SPOTIFY_PATH =
  "M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12s12-5.4 12-12S18.66 0 12 0m5.521 17.34c-.24.359-.66.48-1.021.24c-2.82-1.74-6.36-2.101-10.561-1.141c-.418.122-.779-.179-.899-.539c-.12-.421.18-.78.54-.9c4.56-1.021 8.52-.6 11.64 1.32c.42.18.479.659.301 1.02m1.44-3.3c-.301.42-.841.6-1.262.3c-3.239-1.98-8.159-2.58-11.939-1.38c-.479.12-1.02-.12-1.14-.6s.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2m.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721c-.18-.601.18-1.2.72-1.381c4.26-1.26 11.28-1.02 15.721 1.621c.539.3.719 1.02.419 1.56c-.299.421-1.02.599-1.559.3";

const DEFAULT_BARS = [14, 32, 14, 62, 22, 84, 44, 28, 54, 36, 74, 22, 62, 84, 48, 66, 40, 30, 76, 52, 20, 36, 14];

// Film grain, tiled over the card in overlay.
const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .07 0'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)'/%3E%3C/svg%3E")`;

// Card outline with the lanyard slot punched out (x 375–525, y 26–60, fully rounded), used as a mask
// so the hole is see-through. The slot is centred, so it lines up on both faces.
const SLOT = { left: 375, top: 26, width: 150, height: 34 };
const SLOT_MASK = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_W} ${CARD_H}" preserveAspectRatio="none"><path fill-rule="evenodd" d="M0 0H${CARD_W}V${CARD_H}H0Z M392 26H508A17 17 0 0 1 508 60H392A17 17 0 0 1 392 26Z"/></svg>`
)}")`;

const MASKED: CSSProperties = {
  maskImage: SLOT_MASK,
  WebkitMaskImage: SLOT_MASK,
  maskSize: "100% 100%",
  WebkitMaskSize: "100% 100%",
};

const TILT_SPRING = { stiffness: 170, damping: 18, mass: 0.6 };
const GLARE_SPRING = { stiffness: 220, damping: 26 };
const FLIP_SPRING = { type: "spring", stiffness: 90, damping: 15, mass: 0.9 } as const;

export function PortfolioIdCard({
  className,
  title = "PORTFOLIO ID CARD",
  greeting = "hello my name is...",
  name = "Ajinkya Dharkar",
  birthday = "27.1.2004",
  position = "design engineer, developer,\ncurious bitch, part-time thinker",
  expiry = "never.ever",
  photoSrc = "/portfolio-id-card/photo.png",
  photoAlt = "Portrait",
  signatureSrc = "/portfolio-id-card/signature.png",
  seal = "VERIFIED\nHUMAN",
  quote = "दया ही दुःख का कारण",
  knightSrc = "/portfolio-id-card/knight.png",
  cartoonSrc = "/portfolio-id-card/cartoon.png",
  packSrc = "/portfolio-id-card/pack.png",
  spotifyBars = DEFAULT_BARS,
  cardColor = GREEN,
  maxTilt = 12,
  shine = true,
  maxWidth = 680,
  flipped: flippedProp,
  defaultFlipped = false,
  onFlippedChange,
}: PortfolioIdCardProps) {
  const still = useReducedMotion() ?? false;
  const uid = useId().replace(/:/g, "");

  // ── flip state (controlled or not) ──
  const [flippedState, setFlippedState] = useState(defaultFlipped);
  const flipped = flippedProp ?? flippedState;
  const toggle = useCallback(() => {
    const next = !flipped;
    if (flippedProp === undefined) setFlippedState(next);
    onFlippedChange?.(next);
  }, [flipped, flippedProp, onFlippedChange]);

  // ── fit to container ──
  const rootRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setScale(Math.min(1, entry.contentRect.width / STAGE_W));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // ── tilt + glare ──
  // Pointer position over the card, 0–1 on each axis; 0.5/0.5 is the centre (rest).
  const px = useMotionValue(0.5);
  const py = useMotionValue(0.5);
  const hover = useMotionValue(0);
  const sx = useSpring(px, GLARE_SPRING);
  const sy = useSpring(py, GLARE_SPRING);
  const rotateY = useSpring(useTransform(px, [0, 1], [-maxTilt, maxTilt]), TILT_SPRING);
  const rotateX = useSpring(useTransform(py, [0, 1], [maxTilt, -maxTilt]), TILT_SPRING);
  const lift = useSpring(useTransform(hover, [0, 1], [1, 1.025]), TILT_SPRING);
  const glareOpacity = useSpring(useTransform(hover, [0, 1], [0.35, 1]), GLARE_SPRING);

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (still) return;
    const r = e.currentTarget.getBoundingClientRect();
    px.set(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)));
    py.set(Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
    hover.set(1);
  };
  const onPointerLeave = () => {
    px.set(0.5);
    py.set(0.5);
    hover.set(0);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  };

  const faceBase: CSSProperties = {
    position: "absolute",
    inset: 0,
    backfaceVisibility: "hidden",
    WebkitBackfaceVisibility: "hidden",
  };
  const glare = shine ? <Glare x={sx} y={sy} opacity={glareOpacity} /> : null;

  return (
    <div ref={rootRef} className={cn("relative mx-auto w-full", className)} style={{ maxWidth }}>
      <style>{`@import url('${FONTS_URL}');`}</style>
      <div style={{ height: STAGE_H * scale }}>
        <div
          className="relative origin-top-left"
          style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})`, perspective: 1800 }}
        >
          <motion.div
            role="button"
            tabIndex={0}
            aria-pressed={flipped}
            aria-label={flipped ? "Show the front of the ID card" : "Show the back of the ID card"}
            onClick={toggle}
            onKeyDown={onKeyDown}
            onPointerMove={onPointerMove}
            onPointerLeave={onPointerLeave}
            className="absolute cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-4 focus-visible:ring-offset-transparent"
            style={{
              left: PAD,
              top: PAD,
              width: CARD_W,
              height: CARD_H,
              borderRadius: RADIUS,
              transformStyle: "preserve-3d",
              ...(still ? {} : { rotateX, rotateY, scale: lift }),
            }}
          >
            <motion.div
              className="absolute inset-0"
              style={{ transformStyle: "preserve-3d" }}
              initial={false}
              animate={still ? { rotateY: 0 } : { rotateY: flipped ? 180 : 0 }}
              transition={FLIP_SPRING}
            >
              <motion.div
                style={{ ...faceBase, rotate: -1 }}
                initial={false}
                animate={still ? { opacity: flipped ? 0 : 1 } : { opacity: 1 }}
                transition={{ duration: 0.25 }}
                aria-hidden={flipped}
              >
                <Front
                  uid={uid}
                  cardColor={cardColor}
                  title={title}
                  greeting={greeting}
                  name={name}
                  birthday={birthday}
                  position={position}
                  expiry={expiry}
                  photoSrc={photoSrc}
                  photoAlt={photoAlt}
                  signatureSrc={signatureSrc}
                  seal={seal}
                  glare={glare}
                />
              </motion.div>
              <motion.div
                // Seen through the 180° flip the z-rotation mirrors, so -0.6 reads as the design's 0.6°.
                style={{ ...faceBase, rotateY: still ? 0 : 180, rotate: still ? 0.6 : -0.6 }}
                initial={false}
                animate={still ? { opacity: flipped ? 1 : 0 } : { opacity: 1 }}
                transition={{ duration: 0.25 }}
                aria-hidden={!flipped}
              >
                <Back
                  cardColor={cardColor}
                  quote={quote}
                  knightSrc={knightSrc}
                  cartoonSrc={cartoonSrc}
                  packSrc={packSrc}
                  spotifyBars={spotifyBars}
                  glare={glare}
                />
              </motion.div>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

export default PortfolioIdCard;

// ── laminate glare ──────────────────────────────────────────────────────────────────────────────

function Glare({ x, y, opacity }: { x: MotionValue<number>; y: MotionValue<number>; opacity: MotionValue<number> }) {
  const xp = useTransform(x, (v) => v * 100);
  const yp = useTransform(y, (v) => v * 100);
  // The band slides against the pointer, as a reflection does when the card turns.
  const bx = useTransform(x, (v) => 100 - v * 100);
  const by = useTransform(y, (v) => 100 - v * 100);
  const hotspot = useMotionTemplate`radial-gradient(circle at ${xp}% ${yp}%, rgba(255,255,255,0.55) 0%, rgba(255,255,255,0.18) 22%, rgba(255,255,255,0) 52%)`;
  const spec = useMotionTemplate`radial-gradient(circle at ${xp}% ${yp}%, rgba(255,255,255,0.32) 0%, rgba(255,255,255,0) 18%)`;
  const bandPos = useMotionTemplate`${bx}% ${by}%`;
  const layer: CSSProperties = { position: "absolute", inset: 0, borderRadius: RADIUS };

  return (
    <motion.div aria-hidden className="pointer-events-none" style={{ ...layer, ...MASKED, opacity }}>
      {/* broad soft light: brightens the print without washing it out */}
      <motion.div style={{ ...layer, background: hotspot, mixBlendMode: "overlay" }} />
      {/* small specular hotspot */}
      <motion.div style={{ ...layer, background: spec, mixBlendMode: "screen" }} />
      {/* diagonal gloss band */}
      <motion.div
        style={{
          ...layer,
          backgroundImage:
            "linear-gradient(115deg, rgba(255,255,255,0) 38%, rgba(255,255,255,0.16) 46%, rgba(255,255,255,0.28) 49%, rgba(255,255,255,0.06) 53%, rgba(255,255,255,0) 60%)",
          backgroundSize: "260% 260%",
          backgroundPosition: bandPos,
          mixBlendMode: "screen",
        }}
      />
    </motion.div>
  );
}

// ── shared card body ────────────────────────────────────────────────────────────────────────────

function CardBody({ cardColor }: { cardColor: string }) {
  const light = `color-mix(in oklab, ${cardColor}, white 10%)`;
  const deep = `color-mix(in oklab, ${cardColor}, black 22%)`;
  return (
    <>
      {/* Drop shadow on its own unmasked layer: outer shadows never paint under the box, so the
          slot stays clear. */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          borderRadius: RADIUS,
          boxShadow:
            "0 2px 4px rgba(20,40,30,.18), 0 30px 50px -20px rgba(15,50,30,.45), 0 60px 90px -40px rgba(15,50,30,.35)",
        }}
      />
      {/* body, lit from the top left, with a bevel */}
      <div
        aria-hidden
        className="absolute inset-0"
        style={{
          ...MASKED,
          borderRadius: RADIUS,
          background: `radial-gradient(120% 90% at 20% 0%, ${light} 0%, ${cardColor} 45%, ${deep} 100%)`,
          boxShadow: "0 1px 0 rgba(255,255,255,.18) inset, 0 -2px 0 rgba(0,0,0,.18) inset",
        }}
      />
      {/* thin printed inner border */}
      <div
        aria-hidden
        className="pointer-events-none absolute"
        style={{ inset: 14, borderRadius: 24, border: "1px solid rgba(244,240,227,.14)" }}
      />
      {/* slot rim: an inset shadow on a transparent pill darkens the top edge of the hole */}
      <div
        aria-hidden
        className="absolute"
        style={{
          ...SLOT,
          borderRadius: 20,
          boxShadow: "inset 0 3px 5px rgba(0,0,0,.28), 0 1px 0 rgba(255,255,255,.2)",
        }}
      />
    </>
  );
}

/** Fine film grain over the print, under the laminate glare. */
function Grain() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{ ...MASKED, borderRadius: RADIUS, backgroundImage: GRAIN, mixBlendMode: "overlay" }}
    />
  );
}

// ── front ───────────────────────────────────────────────────────────────────────────────────────

interface FrontProps {
  uid: string;
  cardColor: string;
  title: string;
  greeting: string;
  name: string;
  birthday: string;
  position: string;
  expiry: string;
  photoSrc: string;
  photoAlt: string;
  signatureSrc: string;
  seal: string;
  glare: ReactNode;
}

const FIELD: CSSProperties = { fontSize: 21, lineHeight: 1.2, letterSpacing: "0.01em" };

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <p style={FIELD}>
      <span style={{ opacity: 0.78 }}>{label}</span> <span style={{ fontWeight: 700 }}>{value}</span>
    </p>
  );
}

// Translucent washi tape with torn ends.
const TAPE: CSSProperties = {
  position: "absolute",
  width: 82,
  height: 26,
  zIndex: 2,
  transform: "rotate(-45deg)",
  background: "linear-gradient(180deg, rgba(250,247,236,.72), rgba(236,231,214,.62))",
  boxShadow: "0 1px 2px rgba(0,0,0,.18)",
  clipPath:
    "polygon(2% 0, 98% 0, 100% 18%, 97% 36%, 100% 54%, 97% 72%, 100% 100%, 2% 100%, 0 80%, 3% 62%, 0 44%, 3% 26%)",
};

function Front({
  uid,
  cardColor,
  title,
  greeting,
  name,
  birthday,
  position,
  expiry,
  photoSrc,
  photoAlt,
  signatureSrc,
  seal,
  glare,
}: FrontProps) {
  const burstId = `pidc-burst-${uid}`;
  return (
    <div
      className="relative h-full w-full antialiased [font-synthesis:none]"
      style={{ fontFamily: FONT.mono, color: CREAM }}
    >
      <CardBody cardColor={cardColor} />
      {/* The print is clipped to the card, so the tape and signature stop at its edge. */}
      <div className="absolute inset-0 overflow-hidden" style={{ ...MASKED, borderRadius: RADIUS }}>
        {/* starburst behind the photo */}
        <svg
          aria-hidden
          width="300"
          height="300"
          viewBox="0 0 300 300"
          className="absolute"
          style={{ left: 440, top: 196, opacity: 0.9 }}
        >
          <defs>
            <radialGradient id={burstId}>
              <stop offset="0" stopColor="#5cb884" /* void-lint-ignore: starburst light */ />
              <stop offset="1" stopColor="#2f8455" /* void-lint-ignore: starburst shade */ />
            </radialGradient>
          </defs>
          <polygon fill={`url(#${burstId})`} points={BURST_POINTS} />
        </svg>

        <h3
          className="absolute whitespace-nowrap"
          style={{
            left: 52,
            top: 76,
            fontFamily: FONT.display,
            fontWeight: 900,
            fontSize: 63,
            lineHeight: 1,
            letterSpacing: "-0.035em",
            textShadow: "0 1px 0 rgba(0,0,0,.25), 0 -1px 0 rgba(255,255,255,.12)",
          }}
        >
          {title}
        </h3>

        <div className="absolute" style={{ left: 54, top: 166, width: 440 }}>
          <p style={{ fontSize: 21, opacity: 0.85 }}>{greeting}</p>
          <p
            className="whitespace-nowrap"
            style={{
              marginTop: 8,
              marginLeft: -4,
              fontFamily: FONT.script,
              fontSize: 66,
              lineHeight: 1.1,
              transform: "rotate(-3deg)",
              transformOrigin: "left",
            }}
          >
            {name}
          </p>
          <div className="flex flex-col" style={{ marginTop: 18, gap: 16 }}>
            <Field label="birthday date:" value={birthday} />
            <p style={{ fontSize: 21, lineHeight: 1.2 }}>
              <span style={{ opacity: 0.78 }}>position:</span>
              <br />
              {/* A typed "\n" (e.g. from a single-line input) breaks the line too. */}
              <b className="whitespace-pre-line">{position.replace(/\\n/g, "\n")}</b>
            </p>
            <Field label="expire date:" value={expiry} />
          </div>
        </div>

        {/* taped photo */}
        <figure
          className="absolute m-0"
          style={{
            right: 56,
            top: 162,
            width: 280,
            height: 290,
            padding: 7,
            background: "#0b0b0b", // void-lint-ignore: photo print border
            transform: "rotate(1.2deg)",
            boxShadow: "0 14px 26px -10px rgba(0,0,0,.6)",
          }}
        >
          {photoSrc ? (
            <img
              src={photoSrc}
              alt={photoAlt}
              draggable={false}
              className="block size-full object-cover"
              style={{ filter: "contrast(1.08) brightness(1.05)" }}
            />
          ) : null}
          <span aria-hidden style={{ ...TAPE, left: -32, top: -2 }} />
          <span aria-hidden style={{ ...TAPE, right: -32, bottom: -2 }} />
        </figure>

        {/* holographic seal */}
        {seal ? (
          <div
            className="absolute grid place-items-center rounded-full"
            style={{
              right: 304,
              top: 402,
              width: 62,
              height: 62,
              transform: "rotate(-12deg)",
              background: "conic-gradient(from 30deg, #ffd6f5, #c6f1ff, #d8ffcf, #fff3b8, #ffc8e9, #c9d1ff, #ffd6f5)", // void-lint-ignore: holographic foil
              boxShadow: "0 0 0 2px rgba(255,255,255,.5) inset, 0 6px 12px -4px rgba(0,0,0,.4)",
            }}
          >
            <span
              className="whitespace-pre-line text-center"
              style={{
                fontFamily: FONT.display,
                fontWeight: 900,
                fontSize: 9,
                lineHeight: 1.15,
                letterSpacing: "0.06em",
                color: "rgba(20,60,40,.7)",
              }}
            >
              {seal.replace(/\\n/g, "\n")}
            </span>
          </div>
        ) : null}

        {signatureSrc ? (
          <img
            src={signatureSrc}
            alt=""
            draggable={false}
            className="absolute h-auto"
            style={{
              right: 108,
              top: 452,
              width: 158,
              zIndex: 3,
              rotate: "14deg",
              transform: "rotate(-2deg)",
              filter: `drop-shadow(0 0 .5px ${CREAM}) drop-shadow(0 2px 1px rgba(0,0,0,.3))`,
            }}
          />
        ) : null}
      </div>
      <Grain />
      {glare}
    </div>
  );
}

// ── back ────────────────────────────────────────────────────────────────────────────────────────

interface BackProps {
  cardColor: string;
  quote: string;
  knightSrc: string;
  cartoonSrc: string;
  packSrc: string;
  spotifyBars: number[];
  glare: ReactNode;
}

/** Round vinyl sticker: paper rim, lift shadow, glossy sheen. */
function Sticker({
  left,
  top,
  size,
  rotate,
  background,
  color,
  children,
}: {
  left: number;
  top: number;
  size: number;
  rotate: number;
  background: string;
  color?: string;
  children: ReactNode;
}) {
  return (
    <div
      className="absolute grid place-items-center overflow-hidden rounded-full text-center"
      style={{
        left,
        top,
        width: size,
        height: size,
        transform: `rotate(${rotate}deg)`,
        background,
        color,
        border: `7px solid ${PAPER}`,
        boxShadow: "0 1px 1px rgba(0,0,0,.15), 0 10px 18px -6px rgba(0,0,0,.45)",
      }}
    >
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background: "linear-gradient(135deg, rgba(255,255,255,.28), transparent 40%, transparent 70%, rgba(0,0,0,.08))",
        }}
      />
    </div>
  );
}

/** Die-cut sticker edge that follows the artwork's outline. */
const diecut = (w: number) =>
  `drop-shadow(${w}px 0 0 ${PAPER}) drop-shadow(-${w}px 0 0 ${PAPER}) drop-shadow(0 ${w}px 0 ${PAPER}) drop-shadow(0 -${w}px 0 ${PAPER}) drop-shadow(0 10px 10px rgba(0,0,0,.4))`;

const COMIC_RED = "#e3000f"; // void-lint-ignore: comic lettering
const COMIC_YELLOW = "#ffd400"; // void-lint-ignore: comic lettering
const COMIC_INK = "#111"; // void-lint-ignore: comic lettering

function Back({ cardColor, quote, knightSrc, cartoonSrc, packSrc, spotifyBars, glare }: BackProps) {
  return (
    <div
      className="relative h-full w-full antialiased [font-synthesis:none]"
      style={{ fontFamily: FONT.mono, color: CREAM }}
    >
      <CardBody cardColor={cardColor} />

      {/* line doodle */}
      <svg
        aria-hidden
        width="260"
        height="440"
        viewBox="0 0 260 440"
        fill="none"
        stroke={DOODLE}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="absolute"
        style={{ right: 30, top: 40, opacity: 0.9 }}
      >
        <path d="M8 34c40-6 90-2 128 4s70 2 112-6" />
        <path d="M48 60c30 4 70 2 110 6" />
        <path d="M118 52l10 8-12 6" />
        <path d="M108 34l2 4" />
        <path d="M196 96c10 40 8 70 2 104" />
        <path d="M220 92c6 30 10 64 2 98-6 26 2 60 12 92" />
        <path d="M234 310c-10 20-20 40-34 58" />
        <path d="M178 196c-6 22-4 48 4 70 6 18 4 36-6 52" />
        <path d="M168 330c10 30 26 56 44 78" />
        <circle cx="206" cy="172" r="2.5" fill={DOODLE} />
        <circle cx="58" cy="28" r="3" fill={DOODLE} />
        <circle cx="222" cy="414" r="5" fill={DOODLE} stroke="none" />
      </svg>

      {/* quote, top right */}
      {quote ? (
        <p
          lang="hi"
          className="absolute"
          style={{
            left: 613,
            top: 21,
            width: 334,
            padding: "4px 16px 2px 14px",
            fontFamily: FONT.deva,
            fontSize: 30,
            lineHeight: 1.2,
            textShadow: "0 2px 3px rgba(0,0,0,.25)",
          }}
        >
          {quote}
        </p>
      ) : null}

      {/* Spotify code */}
      <div className="absolute flex items-center" style={{ left: 60, top: 440, gap: 26 }}>
        <div
          className="grid place-items-center rounded-full"
          style={{ width: 80, height: 80, background: CREAM, boxShadow: "0 4px 10px -4px rgba(0,0,0,.4)" }}
        >
          <svg aria-hidden width="56" height="56" viewBox="0 0 24 24">
            <path fill={cardColor} d={SPOTIFY_PATH} />
          </svg>
        </div>
        <div aria-hidden className="flex items-center" style={{ height: 84, gap: 7 }}>
          {spotifyBars.map((h, i) => (
            <span key={i} style={{ width: 7, height: Math.min(84, h), borderRadius: 4, background: CREAM }} />
          ))}
        </div>
      </div>

      <Grain />
      {/* The laminate sits over the print; the stickers are stuck on top of it. */}
      {glare}

      {/* chess knight */}
      {knightSrc ? (
        <Sticker left={46} top={26} size={194} rotate={-4} background="#f3f0e6" /* void-lint-ignore: sticker paper */>
          <img
            src={knightSrc}
            alt=""
            draggable={false}
            className="size-full object-cover"
            style={{ transform: "scale(1.06)", filter: "contrast(1.15)" }}
          />
        </Sticker>
      ) : null}

      {/* cartoon portrait */}
      {cartoonSrc ? (
        <Sticker left={219.45} top={54.74} size={146} rotate={8} background={PAPER}>
          <img
            src={cartoonSrc}
            alt=""
            draggable={false}
            className="size-full object-cover"
            style={{ transform: "scale(1.04) translateY(4px)", translate: "-3.97px -3.08px" }}
          />
        </Sticker>
      ) : null}

      {/* pixel-art pack: die-cut, no circle */}
      {packSrc ? (
        <img
          src={packSrc}
          alt=""
          draggable={false}
          className="absolute h-auto"
          style={{
            left: 599.8,
            top: 228.35,
            width: 128,
            transform: "rotate(8deg)",
            imageRendering: "pixelated",
            filter: diecut(4),
          }}
        />
      ) : null}

      {/* ICONIC NEVER GETS OLD. — die-cut comic lettering */}
      <div
        className="absolute text-center"
        style={{ left: 384, top: 84, width: 200, transform: "rotate(6deg)", filter: diecut(5) }}
      >
        <div
          style={{
            translate: "71.27px -8.25px",
            fontFamily: FONT.comic,
            lineHeight: 0.9,
            color: COMIC_RED,
            WebkitTextStroke: `1.5px ${COMIC_INK}`,
            paintOrder: "stroke",
            textShadow: `1px 1px 0 ${COMIC_YELLOW}, 2px 2px 0 ${COMIC_YELLOW}, 3px 3px 0 ${COMIC_YELLOW}, 4px 4px 0 ${COMIC_YELLOW}, 5px 5px 0 ${COMIC_INK}`,
          }}
        >
          <div style={{ fontSize: 66, letterSpacing: "0.01em", transform: "rotate(-5deg) skewX(-6deg)" }}>ICONIC</div>
          <div
            style={{
              marginTop: 4,
              fontSize: 22,
              letterSpacing: "0.14em",
              color: COMIC_YELLOW,
              textShadow: `2px 2px 0 ${COMIC_INK}`,
              transform: "rotate(2deg)",
            }}
          >
            NEVER GETS
          </div>
          <div style={{ marginTop: 2, fontSize: 56, letterSpacing: "0.04em", transform: "rotate(4deg) skewX(6deg)" }}>
            OLD.
          </div>
        </div>
      </div>

      {/* carpe diem */}
      <Sticker left={304.27} top={196.87} size={176} rotate={-7} background="#b6a8fa" /* void-lint-ignore: lilac sticker */>
        <div
          className="relative text-left italic"
          style={{
            marginLeft: -2,
            transform: "rotate(-6deg)",
            fontFamily: FONT.fell,
            color: "#0e0b1c", // void-lint-ignore: sticker ink
            WebkitTextStroke: "0.6px #0e0b1c", // void-lint-ignore: sticker ink
          }}
        >
          <div style={{ fontSize: 50, lineHeight: 0.9 }}>carpe</div>
          <div style={{ marginLeft: 34, fontSize: 50, lineHeight: 0.9 }}>diem</div>
        </div>
      </Sticker>

      {/* stay curious, with a peeling corner */}
      <Sticker left={705.83} top={99.38} size={160} rotate={-5} background="#ff6326" /* void-lint-ignore: orange sticker */ color={INK}>
        <div className="flex flex-col items-center" style={{ gap: 8 }}>
          <svg aria-hidden width="70" height="70" viewBox="0 0 70 70" fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round">
            <circle cx="35" cy="35" r="31" />
            <circle cx="25" cy="28" r="1.5" fill={INK} />
            <circle cx="45" cy="28" r="1.5" fill={INK} />
            <path d="M21 42c7 9 21 9 28 0" />
          </svg>
          <span style={{ fontFamily: FONT.mono, fontWeight: 700, fontSize: 12, letterSpacing: "0.18em" }}>
            STAY CURIOUS
          </span>
        </div>
        <span
          aria-hidden
          className="absolute"
          style={{
            right: -2,
            top: -2,
            width: 52,
            height: 52,
            borderBottomLeftRadius: 14,
            background: `linear-gradient(225deg, ${cardColor} 0 50%, #e6e1d2 50% 62%, ${PAPER} 62%)`, // void-lint-ignore: sticker backing paper
            boxShadow: "-3px 3px 5px -2px rgba(0,0,0,.35)",
          }}
        />
      </Sticker>
    </div>
  );
}
