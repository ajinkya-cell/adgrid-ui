import { registry, type RegistryEntry } from "@/registry";

// Footprint on the 3-column gallery grid (rows are 260px).
//   sm = 1×1 · wide = 2×1 · tall = 1×2 · lg = 2×2 · full = 3 columns × `rows`
export type ShowcaseSize = "sm" | "wide" | "tall" | "lg" | "full";

// How the component sits in its well:
//   scale  — laid out at natural size, then scaled down to fit (small showpieces)
//   native — 1:1, centred; the tile is sized to hold it (big interactive pieces)
//   scroll — 1:1 from the top, scrolling inside the well (content that grows as you use it)
//   fill   — stretched edge to edge (canvases)
export type ShowcaseFit = "scale" | "native" | "scroll" | "fill";

export type ArrowPlacement = "top-left" | "top-right" | "bottom-left" | "bottom-right" | "left" | "right";

export interface ShowcaseHint {
  label: string;
  /** Where the arrow comes from, relative to the anchor point. */
  placement: ArrowPlacement;
  /** Anchor point the arrow points at, as % of the well. */
  at: { x: number; y: number };
  bend?: number;
  /** Arrow scale (default 0.75). */
  size?: number;
  /** Put the note above the arrow's tail rather than under it (default: above for top placements). */
  labelAbove?: boolean;
  /** `false` drops the arrow and leaves just the note at `at`. */
  arrow?: boolean;
  /** Extra px between the arrow's tail and the note (negative pulls the note in). */
  labelGap?: number;
}

export interface ShowcaseTile {
  slug: string;
  size: ShowcaseSize;
  rows?: number;
  fit?: ShowcaseFit;
  hint?: ShowcaseHint;
  /** px kept clear under a scaled demo, so its hint sits below the component instead of over it. */
  hintRoom?: number;
  /** A handwritten note in the page margin to the right of the card, behind a rough bracket. */
  note?: string;
  /** Props passed through to the presentation demo. */
  props?: Record<string, unknown>;
}

// Each block closes whole rows of 3 cells so the bento has no holes.

// The newest components, shown first. The three backgrounds render bare (see page.tsx), without
// the hero copy their /present landings put over them.
export const GALLERY_NEW: ShowcaseTile[] = [
  {
    slug: "turntable-card",
    size: "lg",
    hintRoom: 84,
    hint: { label: "hover the deck", placement: "bottom-right", at: { x: 58, y: 84 }, bend: -0.4, size: 0.6 },
  },
  {
    slug: "ticket-printer",
    size: "tall",
    hint: { label: "hover", placement: "bottom-right", at: { x: 72, y: 66 }, bend: -0.4, size: 0.5 },
  },

  // Two new pieces side by side: the disc card stands tall, the weight wave fills the rest.
  {
    slug: "disc-card",
    size: "tall",
    fit: "native",
    props: { size: 236 },
    hint: { label: "hover · click", placement: "bottom-left", at: { x: 40, y: 80 }, bend: 0.4, size: 0.5 },
  },
  {
    slug: "weight-wave-text",
    size: "lg",
    fit: "native",
    props: { mode: "cursor", text: "Move across me", size: 88, minWeight: 200, maxWeight: 950 },
    hint: { label: "move across", placement: "top-right", at: { x: 68, y: 40 }, bend: 0.4 },
  },

  {
    slug: "selection-text",
    size: "full",
    rows: 1,
    fit: "native",
    props: { size: 104, loop: true },
    hint: { label: "drag across it to select", placement: "top-right", at: { x: 66, y: 46 }, bend: 0.4 },
  },

  {
    slug: "split-flap-board",
    size: "full",
    rows: 2,
    hint: { label: "hover for older commits", placement: "bottom-right", at: { x: 64, y: 72 }, bend: -0.4, labelGap: -2 },
  },

  // The ID card takes two columns; two of the backgrounds stack beside it.
  {
    slug: "portfolio-id-card",
    size: "lg",
    fit: "native",
    props: { maxWidth: 600 },
    hint: { label: "tilt it, click to flip", placement: "bottom-right", at: { x: 70, y: 88 }, arrow: false },
  },
  { slug: "topographic-map", size: "sm", fit: "fill" },
  { slug: "hand-drawn-hatching", size: "sm", fit: "fill" },
  // A single-row band, so the block above closes whole rows.
  { slug: "ascii-field", size: "full", rows: 1, fit: "fill" },

  { slug: "developer-portfolio", size: "full", rows: 3, fit: "scroll", note: "a full template, scroll it" },
];

export const GALLERY_TOP: ShowcaseTile[] = [
  // The AI section: sidebar, thread list and a live chat panel in one piece.
  { slug: "chat-sidebar", size: "full", rows: 3, fit: "native", note: "check out all the AI components" },
  { slug: "github-heatmap", size: "full", rows: 2, fit: "native", props: { variant: "machined", showStats: true } },

  {
    slug: "now-playing-card",
    size: "tall",
    hint: { label: "hover me", placement: "bottom-right", at: { x: 56, y: 81 }, bend: -0.45 },
  },
  { slug: "activity-card", size: "wide" },
  {
    slug: "inspect-text",
    size: "wide",
    fit: "native",
    hint: { label: "hover a word", placement: "top-right", at: { x: 74, y: 36 }, bend: 0.4 },
  },

  {
    slug: "polaroid-stack",
    size: "full",
    rows: 3,
    fit: "native",
    props: { bare: true },
    hint: { label: "click a print", placement: "top-right", at: { x: 60, y: 42 }, bend: 0.4 },
  },

  {
    slug: "folder-reveal",
    size: "tall",
    fit: "native",
    props: { bare: true, size: 220 },
    hint: { label: "hover", placement: "top-right", at: { x: 72, y: 30 }, bend: 0.45 },
  },
  {
    slug: "book",
    size: "lg",
    fit: "native",
    props: { bare: true },
    hint: { label: "open the cover", placement: "bottom-right", at: { x: 62, y: 74 }, bend: -0.4 },
  },
];

export const GALLERY_BOTTOM: ShowcaseTile[] = [
  { slug: "chat-faq", size: "lg", fit: "scroll" },
  { slug: "text-shuffle", size: "sm" },
  { slug: "hatched-text", size: "sm" },
  { slug: "living-text", size: "wide", props: { className: "flex-nowrap", liquify: false } },
  { slug: "dot-matrix", size: "sm", note: "check out all the variants" },

  { slug: "globe", size: "tall" },
  { slug: "anisotropic-knob", size: "sm" },
  { slug: "wheel-picker", size: "sm" },
  { slug: "matrix-rain", size: "wide", fit: "fill" },

  // Prompt input and streaming text live inside the chat sidebar tile above.
  { slug: "coverflow-carousel", size: "full", rows: 2 },
];

export type ResolvedTile = ShowcaseTile & { entry: RegistryEntry };

const resolve = (tiles: ShowcaseTile[]) =>
  tiles
    .map((tile) => ({ ...tile, entry: registry.find((item) => item.slug === tile.slug) }))
    .filter((tile): tile is ResolvedTile => Boolean(tile.entry));

export const NEW_TILES = resolve(GALLERY_NEW);
export const TOP_TILES = resolve(GALLERY_TOP);
export const BOTTOM_TILES = resolve(GALLERY_BOTTOM);

// + the clock.
export const SHOWCASE_COUNT = NEW_TILES.length + TOP_TILES.length + BOTTOM_TILES.length + 1;
