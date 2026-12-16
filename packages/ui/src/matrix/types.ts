import type { CSSProperties } from "react";

export type DotMatrixAnimation =
  | "wave"
  | "text"
  | "scroll-text"
  | "clock"
  | "equalizer"
  | "audio"
  | "noise"
  | "sparkle"
  | "ripple"
  | "snake"
  | "rain"
  | "image";

/** What each animation sees on every frame. Plugins only write brightness (0–1). */
export interface AnimationContext {
  /** rows × columns */
  count: number;
  rows: number;
  columns: number;
  time: number;
  deltaTime: number;
  speed: number;
  text: string;
  /** All messages for the text modes; `text` is the current one. */
  messages: string[];
  loop: boolean;
  audioAnalyser: AnalyserNode | null;
  /** Free per-plugin state; cleared when the animation changes. */
  options: Record<string, any>;
  /** Brightness per dot, row by row. Plugins read and write this. */
  brightness: Float32Array;
  /** Image mode: brightness sampled from `image`, or null while it loads. */
  imageGrid: Float32Array | null;
}

export interface AnimationPlugin {
  name: string;
  init?: (context: AnimationContext) => void;
  update: (context: AnimationContext) => void;
  cleanup?: (context: AnimationContext) => void;
}

export interface DotMatrixProps {
  /* ── Content ── */
  animation?: DotMatrixAnimation;
  /** Text for the text, scroll-text modes. */
  text?: string;
  /** Several messages: text mode wipes between them, scroll-text plays them in turn. */
  messages?: string[];
  /** Image mode: an image URL, sampled into the grid by brightness. Needs CORS for other origins. */
  image?: string;
  /** Image mode: light dots where the image is dark. */
  invertImage?: boolean;
  /** Brightness grid (0–1) drawn over the animation. */
  pattern?: number[][];
  /** Second grid to morph `pattern` into. */
  patternB?: number[][];
  /** 0 shows `pattern`, 1 shows `patternB`. */
  morphProgress?: number;

  /* ── Grid ── */
  rows?: number;
  columns?: number;
  /** Fill the parent: columns (and rows, if the parent has a height) come from its size. */
  fit?: boolean;
  dotSize?: number;
  gap?: number;
  shape?: "circle" | "square" | "rounded" | "diamond";

  /* ── Look ── */
  /** "bare" is only the dots; "panel" sits them in a dark rounded well. */
  variant?: "bare" | "panel";
  color?: string;
  /** Second colour for a gradient across the grid. */
  colorTo?: string;
  /** How `color` blends into `colorTo`. "brightness" tints dim dots with `colorTo`. */
  gradient?: "none" | "horizontal" | "vertical" | "diagonal" | "radial" | "brightness";
  /** Colour of unlit dots. Leave out to use `color` at `inactiveOpacity`; "transparent" hides them. */
  inactiveColor?: string;
  /** How visible unlit dots are when `inactiveColor` is left out (0–1). */
  inactiveOpacity?: number;
  /** Brightness steps: 0 is smooth, 2 is on/off, 4 is a retro display. */
  levels?: number;
  glow?: boolean;
  /** Glow radius in px. */
  blur?: number;

  /* ── Cursor ── */
  /** spotlight lights dots near the pointer, reveal shows the animation only there, repel pushes dots away. */
  cursor?: "none" | "spotlight" | "reveal" | "repel";
  /** Reach of the cursor effect in dots. */
  cursorRadius?: number;

  /* ── Motion ── */
  speed?: number;
  fps?: number;
  paused?: boolean;
  /** Seconds before the animation starts. */
  delay?: number;
  /** Scroll-text and ripple play once when false. */
  loop?: boolean;
  noiseScale?: number;
  seed?: number;
  /** Show a still frame when the visitor asks for reduced motion. On by default. */
  respectReducedMotion?: boolean;
  /**
   * Render the frame at this time (seconds) instead of running the internal
   * loop. Use it to drive the matrix from a timeline, e.g. when rendering video.
   */
  time?: number;

  /* ── Element ── */
  className?: string;
  style?: CSSProperties;
  /** Accessible name. Defaults to the text shown, or a description of the animation. */
  ariaLabel?: string;
}
