"use client";

import { createContext, useContext, type ReactNode } from "react";
import { resolvePalette, type ChartPalette, type ChartPaletteInput } from "./palettes";

// Sets the palette for every chart inside it, so a dashboard is themed once:
//   <ChartTheme palette="amber">…charts…</ChartTheme>
// A chart's own `palette` prop wins over the theme.

const PaletteContext = createContext<ChartPaletteInput | undefined>(undefined);

export function ChartTheme({ palette, children }: { palette?: ChartPaletteInput; children: ReactNode }) {
  return <PaletteContext.Provider value={palette}>{children}</PaletteContext.Provider>;
}

/** The palette input in effect here: the chart's own prop, else the nearest ChartTheme's. */
export function usePaletteInput(own?: ChartPaletteInput): ChartPaletteInput | undefined {
  const themed = useContext(PaletteContext);
  return own ?? themed;
}

/** The palette a chart draws with: its own prop, else the nearest ChartTheme, else mono. */
export function useChartPalette(own?: ChartPaletteInput): ChartPalette {
  const themed = useContext(PaletteContext);
  return resolvePalette(own ?? themed);
}
