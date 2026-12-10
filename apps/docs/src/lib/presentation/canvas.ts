"use client";

import { usePresentationStore } from "./store";

// Some components are made for a light surface (the Clean material, the paper kit) and look
// wrong on the dark, metallic canvas every other component sits on. They name their own canvas
// here. While the canvas setting is on "Match component" (the default) the canvas follows the
// component; once you pick a swatch, your colour wins everywhere until you switch back.

const CLEAN = "#ebebeb";
const PAPER = "#efe6d6";

export const COMPONENT_CANVAS: Record<string, string> = {
  "clean-button": CLEAN,
  "clean-switcher": CLEAN,
  "clean-checkbox": CLEAN,
  "paper-board": PAPER,
  paper: PAPER,
  "washi-tape": PAPER,
  highlighter: PAPER,
  sticker: PAPER,
  "pencil-rule": PAPER,
  "torn-edge": PAPER,
  "ink-wash-progress": PAPER,
  "handy-scroll": PAPER,
  "shelf-books": PAPER,
  "sketch-map": PAPER,
};

export const DEFAULT_CANVAS = "#111111";

/** Relative luminance (sRGB), 0..1. */
export function luminance(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

export const isLightCanvas = (hex: string) => luminance(hex) > 0.4;

/** The canvas colour actually in use for a component, and where it came from. */
export function resolveCanvas(slug: string | null | undefined, canvasColor: string | undefined, canvasMode: "auto" | "custom" | undefined) {
  const own = slug ? COMPONENT_CANVAS[slug] : undefined;
  const chosen = canvasColor ?? DEFAULT_CANVAS;
  if (canvasMode === "custom") return { color: chosen, fromComponent: false };
  if (own) return { color: own, fromComponent: true };
  // Matching, and the component has no canvas of its own: the dark canvas it was designed on.
  // Your last dark colour carries over; a light one doesn't, since dark components look wrong on it.
  return { color: isLightCanvas(chosen) ? DEFAULT_CANVAS : chosen, fromComponent: false };
}

export function useCanvasColor(slug?: string | null) {
  const current = usePresentationStore((s) => s.componentSlug);
  const canvasColor = usePresentationStore((s) => s.settings.canvasColor);
  const canvasMode = usePresentationStore((s) => s.settings.canvasMode);
  return resolveCanvas(slug ?? current, canvasColor, canvasMode);
}
