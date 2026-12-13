"use client";

import { useEffect, useRef, useState } from "react";
import { CONTACT } from "./contact.config";

/* ── Local sky ─────────────────────────────────────────────────────
   My city's sky right now as a small pixel painting: flat colour bands, a far
   ridge, a skyline, and a street below it with lamps and cars driving left to
   right. The sun or moon rides its arc by the real local time; windows,
   lamps and headlights come on after dark; a shooting star now and then. */

// Rough guesses by local hour. Tweak freely.
const DOING: { from: number; text: string }[] = [
  { from: 0, text: "probably asleep (or fixing one last bug)" },
  { from: 7, text: "chai, then inbox" },
  { from: 10, text: "deep in code" },
  { from: 13, text: "lunch break" },
  { from: 14, text: "building void/ui" },
  { from: 19, text: "tinkering on side projects" },
  { from: 23, text: "winding down, supposedly" },
];

// Twice the old resolution and no colour noise: flat colours, stepped
// gradients and hand-placed shapes, the way pixel artists keep a scene clean.
const W = 264;
const H = 104;
const HORIZON = 70; // street level; the road is below

type RGB = number[];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lerp = (a: RGB, b: RGB, k: number): RGB => a.map((v, j) => Math.round(v + (b[j] - v) * k));

// Sky keyframes by hour: [hour, zenith, horizon].
const SKY: [number, RGB, RGB][] = [
  [0, hex("#090a1a"), hex("#22204a")],
  [4.8, hex("#0d0e22"), hex("#332a5e")],
  [6, hex("#2a2560"), hex("#e48a72")],
  [7.4, hex("#3f78c4"), hex("#f6cfa0")],
  [9, hex("#3a72c0"), hex("#a8d2f0")],
  [16.4, hex("#3870bc"), hex("#b4d6f0")],
  [17.8, hex("#43347c"), hex("#f49a68")],
  [18.8, hex("#241e52"), hex("#b85a7c")],
  [19.8, hex("#0e0e26"), hex("#2c2654")],
  [24, hex("#090a1a"), hex("#22204a")],
];
function skyAt(h: number) {
  let i = 0;
  while (i < SKY.length - 2 && h >= SKY[i + 1][0]) i++;
  const [h0, z0, o0] = SKY[i];
  const [h1, z1, o1] = SKY[i + 1];
  const k = (h - h0) / (h1 - h0);
  return { zenith: lerp(z0, z1, k), horizon: lerp(o0, o1, k) };
}

function seeded(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
}
const rnd = seeded(11);
const STARS = Array.from({ length: 70 }, () => ({ x: Math.floor(rnd() * W), y: Math.floor(rnd() * (HORIZON - 24)), p: rnd() * 6, big: rnd() < 0.08 }));

// Far ridge: smooth, low.
const RIDGE = Array.from({ length: W }, (_, x) => Math.round(HORIZON - 6 - Math.sin(x * 0.03) * 3 - Math.sin(x * 0.085 + 2) * 2));

// Skyline: blocky towers with stepped tops, set on the shore.
type Tower = { x: number; w: number; h: number; step: number; antenna: boolean; windows: { x: number; y: number; on: number }[] };
const TOWERS: Tower[] = [];
for (let x = 4; x < W - 8; ) {
  const tall = rnd() < 0.28;
  const w = 8 + Math.floor(rnd() * 12);
  const h = (tall ? 24 : 8) + Math.floor(rnd() * (tall ? 16 : 12));
  const windows = [];
  for (let wy = HORIZON - h + 4; wy < HORIZON - 3; wy += 4)
    for (let wx = x + 2; wx < x + w - 2; wx += 3) windows.push({ x: wx, y: wy, on: rnd() });
  TOWERS.push({ x, w, h, step: tall && rnd() < 0.6 ? 3 + Math.floor(rnd() * 3) : 0, antenna: tall && rnd() < 0.55, windows });
  x += w + (rnd() < 0.4 ? 3 + Math.floor(rnd() * 8) : 1);
}

// Clouds as a few overlapping round puffs.
const CLOUDS = Array.from({ length: 4 }, (_, i) => {
  const puffs = Array.from({ length: 4 }, (_, j) => ({ dx: j * 6 + Math.floor(rnd() * 3), r: 3 + Math.floor(rnd() * 3) }));
  return { x: rnd() * W, y: 12 + i * 10 + Math.floor(rnd() * 4), puffs, speed: 1.2 + rnd() * 1.2 };
});

// Traffic: lane 0 is the far lane, lane 1 the near one; everything drives right.
type Vehicle = { lane: 0 | 1; kind: "car" | "van" | "bus"; len: number; speed: number; offset: number; color: RGB };
const CARS: Vehicle[] = [
  { lane: 0, kind: "car", len: 18, speed: 22, offset: 0, color: hex("#e2543c") },
  { lane: 0, kind: "van", len: 22, speed: 18, offset: 150, color: hex("#e8e4d8") },
  { lane: 1, kind: "car", len: 19, speed: 34, offset: 40, color: hex("#3d7fd6") },
  { lane: 1, kind: "bus", len: 34, speed: 26, offset: 210, color: hex("#f2b233") },
  { lane: 1, kind: "car", len: 18, speed: 30, offset: 330, color: hex("#5fbf8f") },
];

type Put = (x: number, y: number, c: RGB) => void;
function drawVehicle(put: Put, x: number, base: number, v: Vehicle, lamp: boolean, road: RGB) {
  const L = v.len;
  const body = v.color;
  const shade = lerp(body, hex("#000000"), 0.35);
  const glass = lamp ? hex("#ffe6a8") : hex("#9cc8ee");
  const dark = hex("#101016");
  const tall = v.kind === "bus" ? 9 : v.kind === "van" ? 7 : 6;
  // Body rows, bottom-up: base-1 .. base-tall.
  for (let r = 1; r <= tall; r++) {
    const y = base - r;
    let from = x, to = x + L - 1;
    if (v.kind === "car") {
      if (r >= 4) { from = x + 4; to = x + L - 6; } // cabin
      if (r === 3) { from = x + 1; to = x + L - 1; }
    } else if (v.kind === "van" && r >= 5) {
      from = x + 1; to = x + L - 5;
    }
    for (let px = from; px <= to; px++) put(px, y, r === 1 ? shade : body);
  }
  // Windows.
  const wy0 = v.kind === "bus" ? base - 7 : base - (v.kind === "van" ? 6 : 5);
  const wy1 = v.kind === "bus" ? base - 5 : wy0;
  for (let y = wy0; y <= wy1; y++)
    for (let px = x + (v.kind === "car" ? 5 : 2); px <= x + L - (v.kind === "car" ? 7 : 6); px++)
      if (v.kind === "car" ? px !== x + Math.floor(L / 2) - 1 : (px - x) % 5 !== 1) put(px, y, glass);
  // Wheels.
  for (const wx of [x + 3, x + L - 6]) { put(wx, base, dark); put(wx + 1, base, dark); put(wx + 2, base, dark); put(wx + 1, base - 1, dark); }
  // Lights: head at the front (right), tail at the back.
  put(x + L - 1, base - 2, lamp ? hex("#fff4c8") : hex("#ffe08a"));
  put(x, base - 2, lamp ? hex("#ff3b30") : hex("#b8342a"));
  if (lamp)
    for (let i = 1; i <= 12; i++)
      for (let dy = -1; dy <= 1; dy++)
        if ((i + dy) % 2 === 0 || i < 5) put(x + L - 1 + i, base - 2 + dy + (i > 6 && dy === 1 ? 1 : 0), lerp(road, hex("#fff0b8"), 0.55 - i * 0.035));
}

function localHour(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "numeric", hourCycle: "h23", timeZone: CONTACT.timezone }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h + m / 60;
}

function drawSky(ctx: CanvasRenderingContext2D, img: ImageData, h: number, time: number, shoot: { t0: number; x: number; y: number } | null) {
  const d = img.data;
  const { zenith, horizon } = skyAt(h);
  const night = h < 5.6 || h > 19.4 ? 1 : h < 7 ? (7 - h) / 1.4 : h > 18 ? (h - 18) / 1.4 : 0;
  const put = (x: number, y: number, c: RGB) => {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const o = (y * W + x) * 4;
    d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
  };
  const disc = (cx: number, cy: number, r: number, c: RGB, clipY = HORIZON) => {
    for (let y = -r; y <= r; y++)
      for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6 && cy + y < clipY) put(cx + x, cy + y, c);
  };

  // Sky: 12 flat bands, eased so colour pools near the horizon.
  const BANDS = 12;
  for (let y = 0; y < HORIZON; y++) {
    const band = Math.floor(Math.pow(y / HORIZON, 1.5) * BANDS) / (BANDS - 1);
    const c = lerp(zenith, horizon, Math.min(1, band));
    for (let x = 0; x < W; x++) put(x, y, c);
  }

  // Sun or moon on its arc.
  const sunUp = h >= 5.8 && h <= 18.7;
  const t = sunUp ? (h - 5.8) / 12.9 : (((h - 18.7) + 24) % 24) / 11.1;
  const cx = Math.round(W * (0.1 + 0.8 * t));
  const cy = Math.round(HORIZON + 4 - Math.sin(Math.PI * t) * (HORIZON - 16));
  const glow: RGB = sunUp ? hex("#ffd28a") : hex("#c9cbef");
  // Halo: two flat rings, each a little closer to the sky colour.
  const skyAtSun = lerp(zenith, horizon, Math.min(1, cy / HORIZON));
  disc(cx, cy, sunUp ? 16 : 13, lerp(skyAtSun, glow, 0.12));
  disc(cx, cy, sunUp ? 11 : 9, lerp(skyAtSun, glow, 0.26));

  // Stars.
  if (night > 0.1)
    for (const st of STARS) {
      if (Math.hypot(st.x - cx, st.y - cy) < 14) continue;
      const tw = (Math.sin(time * 1.6 + st.p * 3) + 1) / 2;
      if (tw * night < 0.25) continue;
      const c = lerp(zenith, hex("#fff6e0"), 0.45 + tw * 0.55 * night);
      put(st.x, st.y, c);
      if (st.big && tw > 0.6) {
        const arm = lerp(zenith, c, 0.5);
        put(st.x - 1, st.y, arm); put(st.x + 1, st.y, arm); put(st.x, st.y - 1, arm); put(st.x, st.y + 1, arm);
      }
    }

  // Shooting star: a clean diagonal streak, brightest at its head.
  if (shoot && night > 0.5) {
    const p = (time - shoot.t0) / 0.8;
    if (p >= 0 && p <= 1)
      for (let i = 0; i < 12; i++) {
        const q = p * 60 - i;
        if (q < 0) continue;
        put(shoot.x + q, shoot.y + q * 0.4, lerp(zenith, hex("#fff6e0"), 1 - i / 12));
      }
  }

  // The disc itself: sun with a lit core, moon as a crescent.
  if (sunUp) {
    disc(cx, cy, 6, hex("#ffc85a"));
    disc(cx, cy, 4, hex("#fff1c8"));
  } else {
    const R = 6;
    for (let y = -R; y <= R; y++)
      for (let x = -R; x <= R; x++)
        if (x * x + y * y <= R * R + 3 && (x - 3) ** 2 + (y - 2) ** 2 > (R - 0.5) ** 2 && cy + y < HORIZON) put(cx + x, cy + y, hex("#eef0ff"));
  }

  // Clouds: a lit top and a shaded underside, drifting.
  if (night < 0.9) {
    const lit = lerp(horizon, hex("#ffffff"), 0.55);
    const shade = lerp(zenith, horizon, 0.7);
    for (const c of CLOUDS) {
      const span = 30;
      const x0 = ((c.x + time * c.speed) % (W + span)) - span;
      for (const p of c.puffs) {
        disc(x0 + p.dx, c.y, p.r, shade);
        disc(x0 + p.dx, c.y - 1, p.r, lit);
      }
      for (let x = -2; x < c.puffs.length * 6 + 2; x++) put(x0 + x, c.y + 3, shade);
    }
  }

  // Far ridge, hazy.
  const ridge = lerp(horizon, zenith, 0.55);
  for (let x = 0; x < W; x++) for (let y = RIDGE[x]; y < HORIZON; y++) put(x, y, ridge);

  // Skyline.
  const ink: RGB = lerp(hex("#0a0a12"), zenith, 0.15);
  const winOn: RGB = hex("#ffcf7a");
  const winOff: RGB = lerp(ink, zenith, 0.25);
  for (const tw of TOWERS) {
    for (let y = HORIZON - tw.h; y < HORIZON; y++) for (let x = tw.x; x < tw.x + tw.w; x++) put(x, y, ink);
    if (tw.step) for (let y = HORIZON - tw.h - tw.step; y < HORIZON - tw.h; y++) for (let x = tw.x + 2; x < tw.x + tw.w - 2; x++) put(x, y, ink);
    const top = HORIZON - tw.h - tw.step;
    if (tw.antenna) {
      for (let y = top - 6; y < top; y++) put(tw.x + (tw.w >> 1), y, ink);
      if (night > 0.4 && Math.floor(time * 1.1 + tw.x) % 3 === 0) put(tw.x + (tw.w >> 1), top - 7, hex("#ff5a4e"));
    }
    for (const w of tw.windows) {
      const lit = night > 0.3 ? w.on < 0.32 : w.on < 0.04;
      const c = lit ? winOn : winOff;
      put(w.x, w.y, c); put(w.x + 1, w.y, c); put(w.x, w.y + 1, c); put(w.x + 1, w.y + 1, c);
    }
  }

  // The street: a sidewalk with lamps, two lanes with a dashed centre line,
  // and pixel cars driving left to right. After dark the lamps light pools on
  // the pavement and the cars run headlights and red tail lights.
  const lamp = night > 0.35;
  const walk = lerp(lerp(hex("#3a3a44"), horizon, 0.18), hex("#0a0a12"), night * 0.55);
  const curb = lerp(walk, hex("#000000"), 0.35);
  const asphalt = lerp(lerp(hex("#26262e"), zenith, 0.12), hex("#07070c"), night * 0.6);
  const asphaltDark = lerp(asphalt, hex("#000000"), 0.18);
  const ROAD_TOP = HORIZON + 4;
  const ROAD_BOTTOM = H - 4;
  for (let y = HORIZON; y < H; y++) {
    const c = y < HORIZON + 3 ? walk : y === HORIZON + 3 ? curb : y >= ROAD_BOTTOM + 1 ? walk : y === ROAD_BOTTOM ? curb : (y - ROAD_TOP) % 9 === 0 ? asphaltDark : asphalt;
    for (let x = 0; x < W; x++) put(x, y, c);
  }
  // Centre line: dashes.
  const mid = Math.round((ROAD_TOP + ROAD_BOTTOM) / 2);
  const dash = lerp(hex("#e8d9a0"), asphalt, night * 0.35);
  for (let x = 0; x < W; x++) if (x % 14 < 8) put(x, mid, dash);

  // Street lamps on the far sidewalk, in front of the skyline.
  const pole = lerp(ink, walk, 0.25);
  for (let lx = 22; lx < W; lx += 48) {
    for (let y = HORIZON - 14; y < HORIZON + 2; y++) put(lx, y, pole);
    put(lx + 1, HORIZON - 14, pole); put(lx + 2, HORIZON - 14, pole);
    const bulb = lamp ? hex("#ffe2a0") : lerp(pole, hex("#c8c8d0"), 0.4);
    put(lx + 2, HORIZON - 13, bulb); put(lx + 3, HORIZON - 13, bulb);
    if (lamp)
      for (let y = HORIZON; y < HORIZON + 3; y++)
        for (let x = lx - 6; x <= lx + 9; x++) if ((x + y) % 2 === 0 || Math.abs(x - lx - 2) < 4) put(x, y, lerp(walk, hex("#ffd890"), 0.35));
  }

  // Traffic.
  for (const car of CARS) {
    const span = W + car.len + 30;
    const x0 = Math.floor(((car.offset + time * car.speed) % span) - car.len - 10);
    const base = car.lane === 0 ? mid - 2 : ROAD_BOTTOM - 2; // y of the wheel row
    drawVehicle(put, x0, base, car, lamp, asphalt);
  }

  ctx.putImageData(img, 0, 0);
}

export function LocalSky({ start }: { start: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !start) return;
    const ctx = canvas.getContext("2d")!;
    const img = ctx.createImageData(W, H);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let raf = 0;
    let last = 0;
    let shoot: { t0: number; x: number; y: number } | null = null;
    const frame = (ts: number) => {
      const time = (ts - t0) / 1000;
      // A shooting star every ~9s on average.
      if (!reduce && (!shoot || time - shoot.t0 > 1) && Math.random() < 0.0035)
        shoot = { t0: time, x: 10 + Math.random() * (W - 90), y: 4 + Math.random() * 16 };
      // 10fps: pixel art reads better choppy, and it keeps it cheap.
      if (ts - last > 100) {
        last = ts;
        drawSky(ctx, img, localHour(new Date()), time, shoot);
      }
      if (!reduce) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [start]);

  const hour = now ? localHour(now) : 12;
  const doing = [...DOING].reverse().find((d) => hour >= d.from)?.text ?? DOING[0].text;
  const time = now
    ? new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: CONTACT.timezone }).format(now)
    : "";
  const day = now ? new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: CONTACT.timezone }).format(now) : "";
  const working = now && day !== "Sat" && day !== "Sun" && hour >= CONTACT.hours.start && hour < CONTACT.hours.end;

  return (
    <div className="contact-term grid overflow-hidden rounded-2xl md:grid-cols-[1.7fr_1fr]">
      <div className="p-2">
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          role="img"
          aria-label={`The sky in ${CONTACT.place} right now, ${time}`}
          className="block w-full rounded-[10px] bg-[#07070d]"
          style={{ imageRendering: "pixelated", aspectRatio: `${W} / ${H}` }}
        />
      </div>
      <div className="flex flex-col justify-start gap-2 px-5 pb-5 pt-2 md:pl-3 md:pt-6">
        <p className="font-geist-pixel text-[11px] uppercase tracking-[0.14em] text-neutral-500">
          {CONTACT.place} · <span className="tabular-nums text-neutral-300">{time || "—"}</span>
        </p>
        <p className="text-lg font-medium leading-snug tracking-[-0.015em] text-neutral-100">I&apos;m {doing}.</p>
        <p className="flex items-center gap-2 text-[12px] text-neutral-500">
          <span aria-hidden="true" className={`size-1.5 ${working ? "bg-[#7ebe98]" : "bg-neutral-600"}`} />
          {working ? "Working hours: replies usually land today" : "Outside working hours: I'll reply when I'm back"}
        </p>
      </div>
    </div>
  );
}
