/** One area of a sketch you can tap to fill. */
export interface SketchRegion {
  /** Unique within the sketch; fills are keyed by it. */
  id: string;
  /** SVG path data for the closed shape. */
  d: string;
  /** Read out to screen readers, e.g. "Roof". Defaults to "Area n". */
  label?: string;
}

/**
 * A line-art drawing to colour in. Regions are painted back to front, so a later region covers an
 * earlier one where they overlap: draw the sky first, then the sun on top of it.
 */
export interface Sketch {
  /** Unique among the sketches; fills are stored per sketch under it. */
  name: string;
  /** The SVG viewBox the paths are drawn in. Around 2.2:1 fills the screen. */
  viewBox: string;
  regions: SketchRegion[];
  /** Ink-only details (stroked, never filled) drawn over everything: window bars, rays, a smile. */
  lines?: string[];
}

/** Colour per region id. A region that isn't listed is blank paper. */
export type Fills = Record<string, string>;

/** Fills for every sketch, keyed by sketch name. */
export type SketchFills = Record<string, Fills>;
