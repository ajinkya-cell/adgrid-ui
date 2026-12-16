// Chart colour: palettes, their shades, and how a series index turns into a stroke, fill, dash and
// wash. Pure data and arithmetic, no React.
//
// "mono" is the original look and stays the default: series are whites at stepped opacity, told
// apart by luminance and dash. A colour palette keeps exactly that structure in one hue (shades),
// so later series still step down and still dash. Categorical gives each series its own hue, and
// keeps the dashes, so colour never carries meaning alone.

import { SLICE_FILLS, TONES, type SeriesTone } from "./scale";

export type ChartPaletteName = "mono" | "amber" | "emerald" | "sky" | "violet" | "rose" | "lime";

/**
 * - a name: one hue in stepped shades ("mono" is the original greyscale)
 * - a list of names: one hue per series (categorical)
 * - a hex colour, or { color }: shades of any brand colour
 */
export type ChartPaletteInput = ChartPaletteName | ChartPaletteName[] | `#${string}` | { color: string };

/** The brightest shade of each palette, picked by eye against the #0c0c0d trays. */
export const PALETTE_BASE: Record<ChartPaletteName, string> = {
  mono: "#f5f5f5",
  amber: "#ffb04a",
  emerald: "#4fdba4",
  sky: "#7cc8f2",
  violet: "#b9a6ff",
  rose: "#ff9aaa",
  lime: "#c4ec6a",
};

export const PALETTE_NAMES = Object.keys(PALETTE_BASE) as ChartPaletteName[];

/** Up, down and the rest, for deltas, candles, status and drop-off. Muted to sit on the dark card. */
export const SEMANTIC = {
  positive: "rgb(126 190 152)",
  negative: "rgb(229 115 115)",
  warning: "rgb(231 180 96)",
  neutral: "rgb(140 140 140)",
} as const;

export interface ResolvedTone extends SeriesTone {
  /** Colour of the area wash (its opacity is `area`). */
  areaColor: string;
}

export interface ChartPalette {
  /** Stroke, fill, dash and wash for the series at this tone step. */
  tone: (i: number) => ResolvedTone;
  /** Fill for slice or ring k ≥ 1 (k = 0 uses the popout gradient). */
  slice: (k: number) => string;
  /** The popout gradient: top (lit) to bottom. */
  pop: { top: string; bottom: string; css: string };
  /** Solid colour of a popout pearl or dot. */
  pearl: string;
  /** True for the original greyscale. */
  mono: boolean;
}

const TRAY = [12, 12, 13] as const;

type RGB = [number, number, number];

export function hexToRgb(hex: string): RGB {
  let h = hex.replace("#", "").trim();
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h.slice(0, 6), 16);
  if (!Number.isFinite(n)) return [245, 245, 245];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const hex = ([r, g, b]: RGB) => `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
const rgba = ([r, g, b]: RGB, a: number) => (a >= 1 ? hex([r, g, b]) : `rgba(${r},${g},${b},${a})`);
const mix = (a: RGB, b: readonly number[], t: number): RGB => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t) as RGB;

/**
 * Nine solid shades of a colour over the tray, darkest (50) to the base (900). For swatches,
 * docs and the contrast check; the charts themselves use the stepped opacities below.
 */
export function shadesOf(color: string): string[] {
  const base = hexToRgb(color);
  return [0.1, 0.18, 0.27, 0.37, 0.48, 0.6, 0.72, 0.86, 1].map((t) => hex(mix([...TRAY] as RGB, base, t)));
}

// Opacity steps for a coloured palette. A little higher than mono's, so the hue stays readable on
// the dark tray instead of washing into grey.
const TONE_ALPHA = [1, 0.62, 0.42, 0.3];
const SLICE_ALPHA = [1, 0.62, 0.44, 0.3, 0.2, 0.13];

const MONO: ChartPalette = {
  mono: true,
  tone: (i) => ({ ...TONES[((i % TONES.length) + TONES.length) % TONES.length], areaColor: "#fff" }),
  slice: (k) => SLICE_FILLS[Math.min(Math.max(k, 1), SLICE_FILLS.length - 1)],
  pop: { top: "#f5f5f5", bottom: "#d9d9d9", css: "linear-gradient(180deg,#f5f5f5 0%,#d9d9d9 100%)" },
  pearl: "#f5f5f5",
};

function popFor(rgb: RGB) {
  const top = hex(rgb);
  const bottom = hex(mix(rgb, [0, 0, 0], 0.13));
  return { top, bottom, css: `linear-gradient(180deg,${top} 0%,${bottom} 100%)` };
}

/** Shades of one colour, structured exactly like mono. */
function shadesPalette(color: string): ChartPalette {
  const rgb = hexToRgb(color);
  return {
    mono: false,
    tone: (i) => {
      const k = ((i % 4) + 4) % 4;
      const a = TONE_ALPHA[k];
      return { stroke: rgba(rgb, a), fill: rgba(rgb, Math.max(0, a - 0.04)), dash: TONES[k].dash, area: TONES[k].area + (k === 0 ? 0.02 : 0.01), areaColor: hex(rgb) };
    },
    slice: (k) => rgba(rgb, SLICE_ALPHA[Math.min(Math.max(k, 1), SLICE_ALPHA.length - 1)]),
    pop: popFor(rgb),
    pearl: hex(rgb),
  };
}

/** One hue per series; later series keep their dash so colour isn't the only cue. */
function categoricalPalette(names: ChartPaletteName[]): ChartPalette {
  const list = names.length ? names : (["mono"] as ChartPaletteName[]);
  const rgbAt = (i: number) => hexToRgb(PALETTE_BASE[list[((i % list.length) + list.length) % list.length]]);
  return {
    mono: false,
    tone: (i) => {
      const rgb = rgbAt(i);
      const k = ((i % 4) + 4) % 4;
      const a = i === 0 ? 1 : 0.88;
      return { stroke: rgba(rgb, a), fill: rgba(rgb, a - 0.06), dash: TONES[k].dash, area: i === 0 ? 0.16 : 0.07, areaColor: hex(rgb) };
    },
    slice: (k) => rgba(rgbAt(k), k < list.length ? 0.85 : 0.5),
    pop: popFor(rgbAt(0)),
    pearl: hex(rgbAt(0)),
  };
}

const cache = new Map<string, ChartPalette>();

/** Turns a palette prop into the colours a chart draws with. Undefined means mono. */
export function resolvePalette(input?: ChartPaletteInput | null): ChartPalette {
  if (!input || input === "mono") return MONO;
  const key = typeof input === "string" ? input : Array.isArray(input) ? `cat:${input.join(",")}` : `c:${input.color}`;
  const hit = cache.get(key);
  if (hit) return hit;
  let p: ChartPalette;
  if (Array.isArray(input)) p = categoricalPalette(input);
  else if (typeof input === "object") p = shadesPalette(input.color);
  else if (input.startsWith("#")) p = shadesPalette(input);
  else p = input in PALETTE_BASE ? shadesPalette(PALETTE_BASE[input as ChartPaletteName]) : MONO;
  cache.set(key, p);
  return p;
}

/* ── Contrast (WCAG 2) ──────────────────────────────────────────── */

const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]: RGB) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

/** A CSS hex or rgba() colour, flattened onto the tray. */
export function onTray(css: string): RGB {
  const m = css.match(/rgba?\(([^)]+)\)/);
  if (!m) return hexToRgb(css);
  const [r, g, b, a = "1"] = m[1].split(",").map((s) => s.trim());
  return mix([...TRAY] as RGB, [+r, +g, +b], +a);
}

export function contrast(a: RGB, b: RGB = [...TRAY] as RGB) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
