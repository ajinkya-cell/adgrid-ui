"use client";

import { SketchTablet, type SketchTabletProps } from "./SketchTablet";

export type SketchTabletDemoProps = Partial<SketchTabletProps>;

/** The tablet with the three sample sketches, for docs and previews. */
export function SketchTabletDemo(props: SketchTabletDemoProps) {
  return (
    <div className="w-full max-w-[900px]">
      <SketchTablet {...props} />
    </div>
  );
}
