"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type MouseEvent, type PointerEvent } from "react";
import { cn } from "../lib/utils";

// A pale pill with coloured gas inside, blue unless told otherwise. The gas is released from the bottom whenever the button comes
// on screen, then drifts slowly. A press blows it away from the pointer and it fills up again.
//
// Drawn on a small canvas at half size: the upscaling does the last of the softening, and a frame
// costs a millisecond or two. Nothing runs while the button is hidden. With reduced motion the
// gas is a still picture.

export interface GasButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Colour of the gas, any CSS colour. Pastels read best. It fades across when this changes. */
  color?: string;
  /** Raise this number to play the press from the centre, e.g. when a shortcut runs the action. */
  burst?: number;
}

type RGB = [number, number, number];
/** The gas at its thinnest, half way, and thickest. */
type Shades = [RGB, RGB, RGB];

/** Seconds the gas takes to fill the button, and how long after a press it starts to refill. */
const FILL = 1.9;
const REFILL_AFTER = 0.22;
/** Seconds until a press has fully played out. */
const PRESS = FILL + REFILL_AFTER + 0.1;
const FRAME_MS = 30;

// ─── Noise ──────────────────────────────────────────────────────────────────

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const smoothstep = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

// A fixed shuffle, so the gas looks the same on every load.
const PERM = (() => {
  const p = Array.from({ length: 256 }, (_, i) => i);
  let seed = 7;
  for (let i = 255; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [p[i], p[j]] = [p[j]!, p[i]!];
  }
  return Uint8Array.from({ length: 512 }, (_, i) => p[i & 255]!);
})();

function gradient(hash: number, x: number, y: number, z: number) {
  const h = hash & 15;
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return (h & 1 ? -u : u) + (h & 2 ? -v : v);
}

/** Perlin noise, about -1 to 1. */
function noise(x: number, y: number, z: number) {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const Z = Math.floor(z);
  const fx = x - X;
  const fy = y - Y;
  const fz = z - Z;
  const u = fade(fx);
  const v = fade(fy);
  const corner = (dx: number, dy: number, dz: number) =>
    gradient(PERM[PERM[PERM[(X + dx) & 255]! + ((Y + dy) & 255)]! + ((Z + dz) & 255)]!, fx - dx, fy - dy, fz - dz);
  const layer = (dz: number) => lerp(lerp(corner(0, 0, dz), corner(1, 0, dz), u), lerp(corner(0, 1, dz), corner(1, 1, dz), u), v);
  return lerp(layer(0), layer(1), fade(fz));
}

// ─── Gas ────────────────────────────────────────────────────────────────────
// `u` runs along the button and `v` up it, both in button heights.

/** How far gas released `s` seconds ago has reached this point, 0 to 1. */
function reach(s: number, u: number, v: number) {
  if (s >= FILL) return 1;
  if (s <= 0) return 0;
  const height = 2.5 * (1 - (1 - s / FILL) ** 1.9);
  return smoothstep(-0.1, 0.85, height - v - 0.55 * (noise(u * 1.5, v * 1.1 - s * 1.4, s * 0.9) + 0.4));
}

/** Gas on its way up is denser near the bottom. */
const rising = (s: number, reached: number, v: number) => (s >= FILL ? 0 : reached * (1 - v) * 0.75 * (1 - smoothstep(0.5, FILL, s)));

/** Where the button was pressed, in button heights, and how many seconds ago. */
interface Press {
  u: number;
  v: number;
  age: number;
}

function density(u: number, v: number, aspect: number, t: number, sinceRelease: number, press: Press | null) {
  // Two slow noises bend a third, which is what makes it curl like gas.
  const a = noise(u * 1.1, v * 1.1 - t * 0.1, t * 0.09);
  const b = noise(u * 1.1 + 7.3, v * 1.1, t * 0.08 + 3);
  const curl =
    noise(u * 0.7 + a * 0.7 - t * 0.06, v * 0.8 + b * 0.7 - t * 0.06, t * 0.1) + 0.3 * noise(u * 1.5 + b * 0.8, v * 1.6 - t * 0.12, t * 0.14 + 9);
  // The thick part wanders from side to side.
  const du = (u - aspect * (0.5 + 0.2 * Math.sin(t * 0.31))) / (aspect * 0.4);
  const dv = (v - 0.74 - 0.12 * Math.sin(t * 0.23 + 1)) / 0.56;
  const gas = smoothstep(-0.12, 1.02, 0.86 * Math.exp(-du * du - dv * dv) + curl * 0.62);

  let amount = reach(sinceRelease, u, v);
  let extra = rising(sinceRelease, amount, v);
  if (press) {
    // A clearing grows from the pointer with a denser ring at its edge, then refills from below.
    const radius = aspect * 1.15 * (1 - Math.exp(-press.age * 4.2));
    const distance = Math.hypot(u - press.u, v - press.v) + 0.12 * noise(u * 3, v * 3, press.age * 2);
    const refill = reach(press.age - REFILL_AFTER, u, v);
    amount = lerp(refill, amount, smoothstep(radius - 0.55, radius + 0.2, distance));
    extra = Math.max(extra, rising(press.age - REFILL_AFTER, refill, v));
    extra += 0.55 * Math.exp(-(((distance - radius) / 0.34) ** 2)) * (1 - smoothstep(0.15, 0.75, press.age));
  }
  return Math.min(1, gas * amount + extra);
}

/** Reads any CSS colour, variables included, as numbers. */
function readColor(el: HTMLElement): RGB {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return [132, 186, 255];
  ctx.fillStyle = getComputedStyle(el).color;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r!, g!, b!];
}

/** Nearly white, then the colour itself, then a deeper one of the same hue. */
function shadesOf(color: RGB): Shades {
  const mix = (from: RGB, to: number, amount: number) => from.map((c) => lerp(c, to, amount)) as RGB;
  let deep = color.map((c) => (c * c) / 255) as RGB;
  // Keep it light enough for the dark label.
  const light = ([r, g, b]: RGB) => 0.2126 * (r / 255) ** 2.2 + 0.7152 * (g / 255) ** 2.2 + 0.0722 * (b / 255) ** 2.2;
  while (light(deep) < 0.25) deep = mix(deep, 255, 0.1);
  return [mix(color, 255, 0.88), light(color) < 0.3 ? mix(deep, 255, 0.35) : color, deep];
}

function draw(canvas: HTMLCanvasElement, shades: Shades, width: number, height: number, t: number, sinceRelease: number, press: Press | null) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = Math.ceil(width / 2);
  const h = Math.ceil(height / 2);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const image = ctx.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const d = density((x + 0.5) / h, 1 - (y + 0.5) / h, width / height, t, sinceRelease, press);
      const [from, to, mix] = d < 0.5 ? ([shades[0], shades[1], d * 2] as const) : ([shades[1], shades[2], d * 2 - 1] as const);
      image.data[i] = lerp(from[0], to[0], mix);
      image.data[i + 1] = lerp(from[1], to[1], mix);
      image.data[i + 2] = lerp(from[2], to[2], mix);
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
}

// ─── Button ─────────────────────────────────────────────────────────────────

export function GasButton({ color = "#84baff", burst = 0, className, style, children, onPointerDown, onClick, ...props }: GasButtonProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pressRef = useRef<{ u: number; v: number; at: number } | null>(null);
  const lastBurst = useRef(burst);
  const targetRef = useRef<Shades | null>(null);
  const repaintRef = useRef<() => void>(() => {});

  const press = (at?: { x: number; y: number }) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const box = canvas.getBoundingClientRect();
    const x = at ? at.x - box.left : box.width / 2;
    const y = at ? at.y - box.top : box.height / 2;
    pressRef.current = { u: x / box.height, v: 1 - y / box.height, at: performance.now() };
  };

  useEffect(() => {
    if (burst === lastBurst.current) return;
    lastBurst.current = burst;
    press();
  }, [burst]);

  useEffect(() => {
    if (!canvasRef.current) return;
    targetRef.current = shadesOf(readColor(canvasRef.current));
    repaintRef.current();
  }, [color]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let released = 0;
    let last = 0;
    let frame = 0;
    let painted = performance.now();
    let shades = targetRef.current ?? shadesOf(readColor(canvas));

    const paint = (now: number) => {
      const target = targetRef.current ?? shades;
      if (still.matches) return draw(canvas, target, width, height, 8, FILL, null);
      // About a third of a second from one colour to the next.
      const step = 1 - Math.exp((painted - now) / 100);
      painted = now;
      shades = shades.map((shade, i) => shade.map((c, j) => lerp(c, target[i]![j]!, step))) as Shades;
      const hit = pressRef.current;
      const age = hit ? Math.max(0, now - hit.at) / 1000 : 0;
      if (hit && age > PRESS) pressRef.current = null;
      draw(canvas, shades, width, height, now / 1000, Math.max(0, now - released) / 1000, hit && age <= PRESS ? { u: hit.u, v: hit.v, age } : null);
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME_MS) return;
      last = now;
      paint(now);
    };
    const start = () => {
      cancelAnimationFrame(frame);
      if (!width) return;
      paint(performance.now());
      if (!still.matches) frame = requestAnimationFrame(tick);
    };

    // A hidden button measures 0, so going from 0 to a real size is it coming on screen.
    const observer = new ResizeObserver(() => {
      if (!width && canvas.offsetWidth) {
        released = performance.now();
        shades = targetRef.current ?? shades;
        pressRef.current = null;
      }
      width = canvas.offsetWidth;
      height = canvas.offsetHeight;
      start();
    });
    observer.observe(canvas);
    // The still picture has no next frame to pick up a new colour in.
    repaintRef.current = () => {
      if (still.matches) start();
    };
    still.addEventListener("change", start);
    return () => {
      observer.disconnect();
      still.removeEventListener("change", start);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <button
      type="button"
      {...props}
      onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
        press({ x: e.clientX, y: e.clientY });
        onPointerDown?.(e);
      }}
      onClick={(e: MouseEvent<HTMLButtonElement>) => {
        // Pressed from the keyboard.
        if (e.detail === 0) press();
        onClick?.(e);
      }}
      className={cn(
        "relative isolate inline-flex h-8 shrink-0 cursor-pointer select-none items-center justify-center overflow-hidden whitespace-nowrap rounded-full px-4",
        "text-[13px] font-medium tracking-[-0.005em] shadow-[0_1px_2px_rgba(0,0,0,0.6),0_4px_12px_-4px_rgba(0,0,0,0.7)]",
        "transition-[scale] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
        "disabled:pointer-events-none disabled:opacity-50",
        className
      )}
      style={{ color: `color-mix(in srgb, ${color} 16%, #050505)`, backgroundColor: `color-mix(in srgb, ${color} 12%, white)`, ...style }}
    >
      <canvas ref={canvasRef} aria-hidden="true" style={{ color }} className="pointer-events-none absolute inset-0 -z-10 size-full" />
      {/* The bright rim. */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 rounded-full shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.75),inset_0_0_7px_1px_rgba(255,255,255,0.55),inset_0_-5px_7px_-4px_rgba(255,255,255,0.6)]"
      />
      {children}
    </button>
  );
}

export default GasButton;
