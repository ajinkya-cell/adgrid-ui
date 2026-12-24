"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
} from "react";
import { cn } from "../lib/utils";

// A now-playing card with a CD tucked into its top edge. The disc spins while the track plays,
// spinning up and coasting down rather than starting or stopping dead. Hover (or focus): the text
// lifts away and the disc travels to the middle of the card while its spin lands upright, then it
// dissolves into a square album cover, inset with a border of card around it. Click toggles play.
//
// Easing follows transitions.dev: smooth-out (0.22, 1, 0.36, 1) for movement, ease-in-out for
// fades and blur; text leaves in 150ms and returns with a 12px, 3px-blur rise, 40ms per line.

export type DiscCardTheme = "light" | "dark";

export interface DiscCardProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Cover art, printed on the disc and bled into the card on hover. */
  /** Cover art for the disc and the album. Without one the disc is blank and there is no album on hover. */
  cover?: string;
  artist?: string;
  title?: string;
  /** Whether the track is playing. Clicking the card toggles it. */
  playing?: boolean;
  /** Called when a click or key press toggles play. */
  onPlayingChange?: (playing: boolean) => void;
  /** Seconds per full turn of the disc at speed. */
  spinDuration?: number;
  /** Card width in px; the height follows. */
  size?: number;
  theme?: DiscCardTheme;
  /** Grow the cover out of the disc to fill the card on hover. */
  revealOnHover?: boolean;
  /** Clicking (or Space/Enter) toggles play. Turn off when play state comes from outside, e.g. a live feed. */
  togglePlayOnClick?: boolean;
}

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Cal+Sans&display=swap');

.dc-root {
  --dc-out: cubic-bezier(0.22, 1, 0.36, 1);
  --dc-io: cubic-bezier(0.45, 0, 0.55, 1);
  position: relative;
  width: var(--dc-w);
  height: calc(var(--dc-w) * 1.02);
  border-radius: calc(var(--dc-w) * 0.16);
  overflow: hidden;
  isolation: isolate;
  cursor: pointer;
  user-select: none;
  outline: none;
  font-family: 'Cal Sans', ui-sans-serif, system-ui, sans-serif;
  transition: transform 400ms var(--dc-out), box-shadow 400ms var(--dc-out);
  -webkit-tap-highlight-color: transparent;
}
.dc-root[data-theme="light"] {
  --dc-ink: #161616;
  --dc-mute: #9a9a9a;
  --dc-track: #d6d6d4;
  background: linear-gradient(180deg, #f3f3f1 0%, #e9e9e7 100%);
  box-shadow:
    0 1px 0 rgba(255,255,255,.9) inset,
    0 0 0 1px rgba(0,0,0,.04),
    0 2px 4px rgba(0,0,0,.04),
    0 24px 48px -24px rgba(0,0,0,.28);
}
.dc-root[data-theme="dark"] {
  --dc-ink: #ededed;
  --dc-mute: #6f6f6f;
  --dc-track: #2c2c2c;
  background: linear-gradient(180deg, #1a1a1a 0%, #111 100%);
  box-shadow:
    0 1px 0 rgba(255,255,255,.07) inset,
    0 0 0 1px rgba(255,255,255,.05),
    0 24px 48px -24px rgba(0,0,0,.8);
}
.dc-root:focus-visible { box-shadow: 0 0 0 2px var(--dc-ink), 0 24px 48px -24px rgba(0,0,0,.4); }
.dc-root[data-reveal="true"] { transform: translateY(-2px); }

/* Hover choreography (phase is set from JS):
   center — the text lifts away; the disc travels to the exact middle of the card and shrinks to
            the album's size while its spin lands on an upright whole turn.
   album  — once upright, the album fades in on top of it, matching the print pixel for pixel,
            and its corners square off; the hub and rings dissolve underneath.
   Leaving rounds the album back into the disc, fades it, and the disc returns to the top edge. */
.dc-cover {
  position: absolute;
  z-index: 2;
  /* Same box the disc's print occupies once it is centred: 0.86w square in the card's middle. */
  left: calc(var(--dc-w) * 0.07);
  top: calc(var(--dc-w) * 0.08);
  width: calc(var(--dc-w) * 0.86);
  height: calc(var(--dc-w) * 0.86);
  border-radius: 50%;
  overflow: hidden;
  opacity: 0;
  box-shadow: 0 0 0 1px rgba(0,0,0,0), 0 12px 28px -12px rgba(0,0,0,0);
  transition:
    border-radius 400ms var(--dc-out),
    box-shadow 300ms var(--dc-io),
    opacity 220ms var(--dc-io) 320ms;
  pointer-events: none;
}
.dc-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
.dc-root[data-phase="album"] .dc-cover {
  opacity: 1;
  /* Concentric with the card's corners: card radius minus the border width. */
  border-radius: calc(var(--dc-w) * 0.09);
  box-shadow: 0 0 0 1px rgba(0,0,0,.08), 0 12px 28px -12px rgba(0,0,0,.45);
  transition:
    opacity 450ms var(--dc-io),
    border-radius 700ms var(--dc-out) 300ms,
    box-shadow 600ms var(--dc-io) 400ms;
}

/* Disc: the wrapper travels; the inner face spins */
.dc-disc {
  position: absolute;
  z-index: 1;
  left: 50%;
  top: calc(var(--dc-w) * 0.06);
  width: calc(var(--dc-w) * 0.94);
  aspect-ratio: 1;
  margin-left: calc(var(--dc-w) * -0.47);
  margin-top: calc(var(--dc-w) * -0.47);
  border-radius: 50%;
  transform: translateY(0) scale(1);
  opacity: 1;
  filter: drop-shadow(0 6px 10px rgba(0,0,0,.18));
  transition:
    opacity 200ms var(--dc-io) 250ms,
    transform 650ms var(--dc-out) 380ms,
    filter 650ms var(--dc-out) 380ms;
  pointer-events: none;
}
.dc-root[data-phase="center"] .dc-disc,
.dc-root[data-phase="album"] .dc-disc {
  /* Centre of the card (0.51w) and the album's width (0.86 / 0.94). */
  transform: translateY(calc(var(--dc-w) * 0.45)) scale(0.914894);
  filter: drop-shadow(0 18px 26px rgba(0,0,0,.34));
  transition:
    transform 750ms var(--dc-out),
    filter 750ms var(--dc-out),
    opacity 200ms var(--dc-io);
}
.dc-root[data-phase="album"] .dc-disc {
  opacity: 0;
  transition:
    transform 750ms var(--dc-out),
    filter 750ms var(--dc-out),
    opacity 250ms var(--dc-io) 400ms;
}
.dc-face, .dc-sheen {
  position: absolute; inset: 0; border-radius: 50%;
  -webkit-mask: radial-gradient(circle closest-side, transparent 9%, #000 calc(9% + 0.6px));
          mask: radial-gradient(circle closest-side, transparent 9%, #000 calc(9% + 0.6px));
}
.dc-face { will-change: transform; overflow: hidden; }
.dc-face > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
/* No cover yet: a bare silver disc, with the rainbow sweep of the data layer showing through. */
.dc-blank {
  position: absolute; inset: 0;
  background:
    radial-gradient(circle closest-side, rgba(255,255,255,0) 60%, rgba(255,255,255,.35) 99%),
    conic-gradient(from 10deg, #e9e9ec, #cfd3dc, #f1e9f4, #d9e6ee, #ececef, #d4d4da, #efe9df, #dfe3ea, #e9e9ec);
}
/* Covers fade in when they arrive or change, instead of popping. */
.dc-face > img, .dc-cover img { animation: dc-in 500ms var(--dc-io) both; }
@keyframes dc-in { from { opacity: 0; } to { opacity: 1; } }
.dc-clear, .dc-ticks, .dc-hub {
  position: absolute; left: 50%; top: 50%; border-radius: 50%; transform: translate(-50%, -50%);
}
/* Clear plastic ring between the label and the hub, with a rainbow from the data layer */
.dc-clear {
  width: 27%; height: 27%;
  background:
    radial-gradient(circle closest-side, rgba(255,255,255,.55), rgba(255,255,255,.15) 70%, rgba(255,255,255,0)),
    conic-gradient(from 30deg, #b9c6ff, #f7b9e5, #ffe3a3, #b5f2d0, #a9d7ff, #d6b8ff, #b9c6ff);
  box-shadow: 0 0 0 1px rgba(0,0,0,.14), inset 0 0 0 1px rgba(255,255,255,.5);
}
/* Fine gold tick ring: the cue your eye reads the spin from */
.dc-ticks {
  width: 27%; height: 27%;
  background: repeating-conic-gradient(rgba(150,110,20,.75) 0 1.2deg, transparent 1.2deg 3.6deg);
  -webkit-mask: radial-gradient(circle closest-side, transparent 86%, #000 87% 95%, transparent 96%);
          mask: radial-gradient(circle closest-side, transparent 86%, #000 87% 95%, transparent 96%);
}
.dc-hub {
  width: 19%; height: 19%;
  background:
    radial-gradient(circle closest-side, #fafafb 0 52%, #c6c6cc 54%, #e4e4e8 72%, #b4b4bb 98%, #8f8f96 100%);
  box-shadow: 0 0 0 1px rgba(0,0,0,.12);
}
/* Fixed light: stays put while the face turns under it */
.dc-sheen {
  background:
    conic-gradient(from 200deg, transparent 0deg, rgba(255,255,255,.22) 30deg, transparent 70deg,
      transparent 180deg, rgba(255,255,255,.14) 215deg, transparent 255deg);
  box-shadow: inset 0 0 0 1px rgba(255,255,255,.28), inset 0 0 0 2px rgba(0,0,0,.06);
  mix-blend-mode: soft-light;
}

/* Text */
.dc-meta {
  position: absolute; z-index: 3;
  left: calc(var(--dc-w) * 0.1); right: calc(var(--dc-w) * 0.1); bottom: calc(var(--dc-w) * 0.1);
  display: flex; flex-direction: column; align-items: flex-start;
  gap: calc(var(--dc-w) * 0.022);
  text-align: left;
  pointer-events: none;
}
.dc-line {
  transition:
    opacity 400ms var(--dc-io) calc(800ms + var(--i) * 40ms),
    transform 400ms var(--dc-out) calc(800ms + var(--i) * 40ms),
    filter 400ms var(--dc-io) calc(800ms + var(--i) * 40ms);
}
.dc-root[data-reveal="true"] .dc-line {
  opacity: 0;
  transform: translateY(12px);
  filter: blur(3px);
  transition:
    opacity 150ms var(--dc-io) calc(var(--i) * 40ms),
    transform 150ms var(--dc-io) calc(var(--i) * 40ms),
    filter 150ms var(--dc-io) calc(var(--i) * 40ms);
}
.dc-artist { color: var(--dc-mute); font-size: calc(var(--dc-w) * 0.052); line-height: 1.15; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dc-title { color: var(--dc-ink); font-size: calc(var(--dc-w) * 0.058); font-weight: 400; line-height: 1.15; letter-spacing: 0; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.dc-wave { display: flex; align-items: center; gap: calc(var(--dc-w) * 0.006); height: calc(var(--dc-w) * 0.06); margin-bottom: calc(var(--dc-w) * 0.008); }
.dc-wave span { width: 1.5px; border-radius: 1px; background: var(--dc-mute); height: var(--h); transform-origin: center; }
.dc-root[data-playing="true"] .dc-wave span { animation: dc-eq 1100ms var(--dc-io) infinite alternate; animation-delay: calc(var(--k) * -170ms); }
@keyframes dc-eq { 0% { transform: scaleY(.35); } 100% { transform: scaleY(1); } }

@media (prefers-reduced-motion: reduce) {
  .dc-root, .dc-cover, .dc-disc, .dc-line { transition-duration: 1ms !important; transition-delay: 0ms !important; }
  .dc-wave span { animation: none !important; }
}
`;

const WAVE = [0.45, 0.75, 1, 0.6, 0.9, 0.5, 0.7];

export function DiscCard({
  cover,
  artist = "",
  title = "",
  playing: playingProp = true,
  onPlayingChange,
  spinDuration = 6,
  size = 300,
  theme = "light",
  revealOnHover = true,
  togglePlayOnClick = true,
  className,
  style,
  onClick,
  onKeyDown,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  ...rest
}: DiscCardProps) {
  const [playing, setPlaying] = useState(playingProp);
  useEffect(() => setPlaying(playingProp), [playingProp]);

  // rest → center (disc travels to the middle while its spin lands upright) → album
  const [phase, setPhase] = useState<"rest" | "center" | "album">("rest");

  const faceRef = useRef<HTMLDivElement>(null);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const periodRef = useRef(spinDuration);
  periodRef.current = Math.max(0.5, spinDuration);
  const reducedRef = useRef(false);
  const labelId = useId();

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedRef.current = mq.matches;
    const on = (e: MediaQueryListEvent) => (reducedRef.current = e.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // Spin. Normally velocity eases toward its target, so the disc spins up and coasts down.
  // On reveal the spin "lands": a cubic carries the angle from where it is, at the speed it has,
  // to the next whole turn at zero speed, so the print ends upright and lines up with the album.
  const angleRef = useRef(0);
  const velRef = useRef(0);
  const landRef = useRef<{ t0: number; a: number; v: number; A: number; T: number } | null>(null);
  const holdRef = useRef(false);
  const wantRef = useRef(false);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    velRef.current = playingRef.current && !reducedRef.current ? 360 / periodRef.current : 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const land = landRef.current;
      if (land) {
        const s = Math.min(1, (now - land.t0) / 1000 / land.T);
        const s2 = s * s, s3 = s2 * s;
        angleRef.current =
          (2 * s3 - 3 * s2 + 1) * land.a + (s3 - 2 * s2 + s) * land.T * land.v + (-2 * s3 + 3 * s2) * land.A;
        if (s >= 1) {
          angleRef.current = 0;
          velRef.current = 0;
          landRef.current = null;
          holdRef.current = true;
          if (wantRef.current) setPhase("album");
        }
      } else if (!holdRef.current) {
        const target = playingRef.current && !reducedRef.current ? 360 / periodRef.current : 0;
        velRef.current += (target - velRef.current) * (1 - Math.exp(-dt / 0.45));
        if (Math.abs(velRef.current) < 0.05 && target === 0) velRef.current = 0;
        angleRef.current = (angleRef.current + velRef.current * dt) % 360;
      }
      if (faceRef.current) faceRef.current.style.transform = `rotate(${(angleRef.current % 360).toFixed(3)}deg)`;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const startReveal = useCallback(() => {
    if (!revealOnHover || !cover || wantRef.current) return;
    wantRef.current = true;
    if (reducedRef.current) {
      landRef.current = null;
      angleRef.current = 0;
      velRef.current = 0;
      holdRef.current = true;
      setPhase("album");
      return;
    }
    setPhase("center");
    if (holdRef.current) {
      setPhase("album");
      return;
    }
    const a = ((angleRef.current % 360) + 360) % 360;
    const v = Math.max(0, velRef.current);
    // Far enough that the disc never has to brake harder than it is already turning.
    const A = Math.ceil((a + (v * 1.2) / 3 + 1) / 360) * 360;
    // Longer landings for longer distances; never shorter than the trip to the middle.
    const T = 0.9 + (0.9 * (A - a)) / 360;
    landRef.current = { t0: performance.now(), a, v, A, T };
  }, [revealOnHover, cover]);

  const endReveal = useCallback(() => {
    if (!wantRef.current) return;
    wantRef.current = false;
    setPhase("rest");
    const land = landRef.current;
    if (land) {
      // Hand the landing's current speed back to the free spin so nothing jumps.
      const s = Math.min(1, (performance.now() - land.t0) / 1000 / land.T);
      const d = ((6 * s * s - 6 * s) * land.a + (3 * s * s - 4 * s + 1) * land.T * land.v + (-6 * s * s + 6 * s) * land.A) / land.T;
      velRef.current = Math.max(0, d);
      landRef.current = null;
    }
    holdRef.current = false;
  }, []);

  const toggle = useCallback(() => {
    setPlaying((p) => {
      onPlayingChange?.(!p);
      return !p;
    });
  }, [onPlayingChange]);

  const handleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (togglePlayOnClick) toggle();
      else e.currentTarget.click();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={togglePlayOnClick ? playing : undefined}
      aria-labelledby={labelId}
      data-theme={theme}
      data-playing={playing}
      data-reveal={phase !== "rest"}
      data-phase={phase}
      className={cn("dc-root", className)}
      style={{ "--dc-w": `${size}px`, ...style } as CSSProperties}
      onClick={(e) => {
        onClick?.(e);
        if (togglePlayOnClick) toggle();
      }}
      onKeyDown={handleKey}
      onPointerEnter={(e) => {
        onPointerEnter?.(e);
        if (e.pointerType !== "touch") startReveal();
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e);
        endReveal();
      }}
      onFocus={(e) => {
        onFocus?.(e);
        if (e.currentTarget.matches(":focus-visible")) startReveal();
      }}
      onBlur={(e) => {
        onBlur?.(e);
        endReveal();
      }}
      {...rest}
    >
      <style>{CSS}</style>
      <span id={labelId} style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
        {`${title ? `${title}${artist ? ` by ${artist}` : ""}` : "No song"}, ${playing ? "playing" : "paused"}.${togglePlayOnClick ? ` Press to ${playing ? "pause" : "play"}.` : ""}`}
      </span>

      <div className="dc-disc" aria-hidden>
        <div className="dc-face" ref={faceRef}>
          {cover ? <img key={cover} src={cover} alt="" draggable={false} /> : <div className="dc-blank" />}
          <div className="dc-clear" />
          <div className="dc-ticks" />
          <div className="dc-hub" />
        </div>
        <div className="dc-sheen" />
      </div>

      <div className="dc-cover" aria-hidden>
        {cover && <img key={cover} src={cover} alt="" draggable={false} />}
      </div>

      <div className="dc-meta" aria-hidden>
        <div className="dc-line dc-wave" style={{ "--i": 0 } as CSSProperties}>
          {WAVE.map((h, k) => (
            <span key={k} style={{ "--h": `${h * 100}%`, "--k": k } as CSSProperties} />
          ))}
        </div>
        <div className="dc-line dc-artist" style={{ "--i": 1 } as CSSProperties}>
          {artist || "\u00a0"}
        </div>
        <div className="dc-line dc-title" style={{ "--i": 2 } as CSSProperties}>
          {title || "\u00a0"}
        </div>
      </div>
    </div>
  );
}

export default DiscCard;
