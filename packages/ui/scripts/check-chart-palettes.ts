// Contrast check for the chart palettes, against the #0c0c0d plot tray.
// Run from packages/ui:  npx tsx scripts/check-chart-palettes.ts
//
// WCAG asks 3:1 for graphics. Tone 0 (the popout series) and tone 1 must meet it in every palette.
// Tones 2 and 3 are deliberately recessive and also differ by dash, so they are reported, not failed.

import { PALETTE_NAMES, contrast, onTray, resolvePalette } from "../src/charts/palettes";

const MIN = 3;
let failed = 0;
const rows: string[] = [];

for (const name of PALETTE_NAMES) {
  const pal = resolvePalette(name);
  const ratios = [0, 1, 2, 3].map((i) => contrast(onTray(pal.tone(i).stroke)));
  const slices = [1, 2, 3].map((k) => contrast(onTray(pal.slice(k))));
  const bad = ratios[0] < MIN || ratios[1] < MIN;
  if (bad) failed++;
  rows.push(
    `${bad ? "FAIL" : "ok  "}  ${name.padEnd(8)} tones ${ratios.map((r) => r.toFixed(2).padStart(5)).join(" ")}   slices ${slices
      .map((r) => r.toFixed(2).padStart(5))
      .join(" ")}`
  );
}

console.log(`Contrast on the tray (need ${MIN}:1 for tones 0 and 1)\n`);
console.log(rows.join("\n"));
if (failed) {
  console.error(`\n${failed} palette(s) below ${MIN}:1`);
  process.exit(1);
}
console.log("\nAll palettes pass.");
