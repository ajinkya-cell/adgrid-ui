import type { Sketch } from "./types";

// Three sample drawings in a 440×200 box, the shape of the tablet's screen. Regions run back to
// front: backgrounds first, details last.

const circle = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const ellipse = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;

/** A teardrop petal from (cx, cy) pointing at `deg`. */
function petal(cx: number, cy: number, deg: number, len: number, spread = 0.55): string {
  const a = (deg * Math.PI) / 180;
  const at = (angle: number, r: number) => `${(cx + Math.cos(angle) * r).toFixed(1)} ${(cy + Math.sin(angle) * r).toFixed(1)}`;
  return `M${cx} ${cy}C${at(a - spread, len * 0.7)} ${at(a - spread * 0.45, len * 1.08)} ${at(a, len)}C${at(a + spread * 0.45, len * 1.08)} ${at(a + spread, len * 0.7)} ${cx} ${cy}Z`;
}

export const houseSketch: Sketch = {
  name: "house",
  viewBox: "0 0 440 200",
  regions: [
    { id: "sky", label: "Sky", d: "M0 0H440V200H0Z" },
    { id: "sun", label: "Sun", d: circle(370, 48, 22) },
    { id: "cloud", label: "Cloud", d: "M58 70C52 58 64 46 78 52C82 36 108 34 116 50C130 44 144 56 138 70Z" },
    { id: "hill-back", label: "Far hill", d: "M0 150C60 112 130 108 200 140C260 120 330 104 440 132V200H0Z" },
    { id: "ground", label: "Ground", d: "M0 164C80 150 160 158 220 164S360 172 440 158V200H0Z" },
    { id: "chimney", label: "Chimney", d: "M232 56H248V92H232Z" },
    { id: "wall", label: "Wall", d: "M150 98H260V170H150Z" },
    { id: "roof", label: "Roof", d: "M140 102L205 52L270 102Z" },
    { id: "door", label: "Door", d: "M193 132H217V170H193Z" },
    { id: "window-left", label: "Left window", d: "M162 114H184V136H162Z" },
    { id: "window-right", label: "Right window", d: "M228 114H250V136H228Z" },
    { id: "trunk", label: "Tree trunk", d: "M318 120H328V166H318Z" },
    { id: "crown", label: "Treetop", d: "M300 126C286 124 284 104 298 100C296 84 316 78 324 88C336 80 352 92 346 104C358 110 352 128 338 126C330 134 310 134 300 126Z" },
    { id: "path", label: "Path", d: "M193 170H217L230 200H180Z" },
  ],
  lines: [
    "M173 114V136M162 125H184",
    "M239 114V136M228 125H250",
    "M212 152h.5",
    "M370 14v-8M370 82v8M336 48h-8M404 48h8M346 24l-6-6M394 24l6-6M346 72l-6 6M394 72l6 6",
  ],
};

export const fishSketch: Sketch = {
  name: "fish",
  viewBox: "0 0 440 200",
  regions: [
    { id: "water", label: "Water", d: "M0 0H440V200H0Z" },
    { id: "sand", label: "Sand", d: "M0 172C90 160 170 180 260 168S390 160 440 172V200H0Z" },
    { id: "weed-left", label: "Left seaweed", d: "M60 174C48 152 72 136 60 112C52 96 68 84 64 70C80 86 72 100 78 116C88 140 68 152 78 174Z" },
    { id: "weed-right", label: "Right seaweed", d: "M380 172C370 150 392 138 382 118C376 104 388 94 386 82C400 98 392 110 398 124C404 146 390 154 396 172Z" },
    { id: "rock", label: "Rock", d: "M300 176C300 160 318 150 334 154C346 146 364 154 362 170C364 178 300 180 300 176Z" },
    { id: "tail", label: "Tail", d: "M266 100L322 62C316 76 314 88 314 100C314 112 316 124 322 138Z" },
    { id: "fin-top", label: "Top fin", d: "M176 74C194 42 236 42 258 72Z" },
    { id: "fin-bottom", label: "Bottom fin", d: "M200 126C210 152 234 152 244 128Z" },
    { id: "body", label: "Body", d: ellipse(208, 100, 64, 36) },
    { id: "stripe", label: "Stripe", d: "M222 65.5C211 84 211 116 222 134.5L240 131.2C229 114 229 86 240 68.8Z" },
    { id: "fin-side", label: "Side fin", d: "M196 104C204 96 222 98 226 108C216 118 202 116 196 104Z" },
    { id: "eye", label: "Eye", d: circle(170, 92, 9) },
    { id: "pupil", label: "Pupil", d: circle(168, 92, 4) },
    { id: "bubble-1", label: "Bubble", d: circle(128, 62, 7) },
    { id: "bubble-2", label: "Bubble", d: circle(116, 38, 5) },
    { id: "bubble-3", label: "Bubble", d: circle(126, 18, 4) },
  ],
  lines: ["M186 80C194 92 194 108 186 120", "M146 106c4 3 9 3 12 0"],
};

const PETALS = [0, 60, 120, 180, 240, 300].map((deg, i) => ({
  id: `petal-${i + 1}`,
  label: "Petal",
  d: petal(220, 62, deg - 90, 40),
}));

export const flowerSketch: Sketch = {
  name: "flower",
  viewBox: "0 0 440 200",
  regions: [
    { id: "sky", label: "Sky", d: "M0 0H440V200H0Z" },
    { id: "grass", label: "Grass", d: "M0 170C100 152 160 176 220 168S360 152 440 168V200H0Z" },
    { id: "stem", label: "Stem", d: "M216 66H224V150H216Z" },
    { id: "leaf-left", label: "Left leaf", d: "M216 132C196 134 180 122 174 106C196 104 210 112 216 124Z" },
    { id: "leaf-right", label: "Right leaf", d: "M224 120C240 104 258 102 272 108C262 126 244 132 224 128Z" },
    ...PETALS,
    { id: "centre", label: "Flower centre", d: circle(220, 62, 15) },
    { id: "pot", label: "Pot", d: "M176 200L168 158H272L264 200Z" },
    { id: "rim", label: "Pot rim", d: "M160 144H280V160H160Z" },
    { id: "tulip-left", label: "Left tulip", d: "M88 122C80 104 84 92 90 86L97 98L104 86L111 98L118 86C124 92 128 104 120 122Z" },
    { id: "tulip-right", label: "Right tulip", d: "M322 116C314 98 318 86 324 80L331 92L338 80L345 92L352 80C358 86 362 98 354 116Z" },
    { id: "butterfly-left", label: "Butterfly wing", d: "M362 40C348 22 330 30 336 46C326 56 344 66 362 48Z" },
    { id: "butterfly-right", label: "Butterfly wing", d: "M366 40C380 22 398 30 392 46C402 56 384 66 366 48Z" },
  ],
  lines: ["M104 122V172", "M338 116V166", "M364 36V52", "M362 36l-4-8M366 36l4-8"],
};

/** The built-in sketches. */
export const sampleSketches: Sketch[] = [houseSketch, fishSketch, flowerSketch];
