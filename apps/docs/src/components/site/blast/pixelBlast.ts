// A pixel-art explosion drawn on a low-resolution canvas that the page scales up with
// `image-rendering: pixelated`. Every pixel is picked from a small fire palette through a 4×4
// Bayer matrix, so gradients turn into the dithered steps of old game explosions.
//
// "detonate" plays a fireball from a point until it covers the screen, holds there smouldering
// until `release()` is called (the next page is ready), then burns away to reveal it.
// "implode" closes the screen from the edges into the centre, then burns away the same way.

export type BlastMode = "detonate" | "implode" | "warp";

export const CELL = 6; // CSS pixels per blast pixel

// Dark smoke → embers → white-hot core. Index 0 is "nothing".
const PALETTE: [number, number, number][] = [
  [0, 0, 0],
  [12, 10, 10], // void smoke, matches the page background so the reveal is seamless
  [34, 27, 25],
  [66, 34, 24],
  [122, 31, 14],
  [184, 52, 15],
  [240, 106, 18],
  [255, 166, 43],
  [255, 226, 107],
  [255, 248, 224],
];
const TOP = PALETTE.length - 1;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

// Tileable value noise, built once and sampled with wrap-around.
const N = 128;
const NOISE = (() => {
  const base = new Float32Array(N * N);
  let seed = 1337;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < base.length; i++) base[i] = rand();
  const out = new Float32Array(N * N);
  // Two smoothed octaves.
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      let v = 0;
      for (const [s, w] of [[8, 0.65], [3, 0.35]] as const) {
        const gx = Math.floor(x / s), gy = Math.floor(y / s);
        const fx = (x % s) / s, fy = (y % s) / s;
        const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
        const g = (a: number, b: number) => base[((b * s) % N) * N + ((a * s) % N)];
        const top = g(gx, gy) + (g(gx + 1, gy) - g(gx, gy)) * ux;
        const bot = g(gx, gy + 1) + (g(gx + 1, gy + 1) - g(gx, gy + 1)) * ux;
        v += (top + (bot - top) * uy) * w;
      }
      out[y * N + x] = v;
    }
  return out;
})();
function noise(x: number, y: number) {
  const ix = ((Math.floor(x) % N) + N) % N;
  const iy = ((Math.floor(y) % N) + N) % N;
  return NOISE[iy * N + ix];
}

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number; heat: number; size: number };

// Timeline, ms.
const GROW = 720; // fireball reaches past every corner
const MIN_HOLD = 820; // never reveal before this
const COOL = 380; // fire settles into smoke before the reveal
const BURN = 1050; // burn-away reveal
const IMPLODE = 620;
const WARP = 1150; // streaks, then white-out, then the browser leaves

export class PixelBlast {
  private ctx: CanvasRenderingContext2D;
  private img: ImageData;
  private w: number;
  private h: number;
  private ox: number;
  private oy: number;
  private reach: number;
  private start = performance.now();
  private releasedAt = -1;
  private burnStart = -1;
  private debris: Particle[] = [];
  private embers: Particle[] = [];
  private last = this.start;
  private raf = 0;
  done = false;

  constructor(
    canvas: HTMLCanvasElement,
    private mode: BlastMode,
    origin: { x: number; y: number },
    private onCovered: () => void,
    private onReveal: () => void,
    private onDone: () => void,
  ) {
    this.w = Math.ceil(window.innerWidth / CELL);
    this.h = Math.ceil(window.innerHeight / CELL);
    canvas.width = this.w;
    canvas.height = this.h;
    this.ctx = canvas.getContext("2d")!;
    this.img = this.ctx.createImageData(this.w, this.h);
    this.ox = origin.x / CELL;
    this.oy = origin.y / CELL;
    this.reach = Math.max(
      Math.hypot(this.ox, this.oy),
      Math.hypot(this.w - this.ox, this.oy),
      Math.hypot(this.ox, this.h - this.oy),
      Math.hypot(this.w - this.ox, this.h - this.oy),
    );
    if (mode === "detonate") this.spawnDebris();
    if (mode === "warp") this.spawnStreaks();
    this.tick = this.tick.bind(this);
    this.raf = requestAnimationFrame(this.tick);
  }

  /** The next page is mounted: the reveal may start. */
  release() {
    if (this.releasedAt < 0) this.releasedAt = performance.now() - this.start;
  }

  cancel() {
    cancelAnimationFrame(this.raf);
  }

  private spawnDebris() {
    for (let i = 0; i < 170; i++) {
      const a = Math.random() * Math.PI * 2;
      // Biased upward a little, like a ground blast.
      const sp = (40 + Math.random() * 190) * (1 + Math.max(0, -Math.sin(a)) * 0.4);
      this.debris.push({
        x: this.ox, y: this.oy,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        life: 0, max: 0.5 + Math.random() * 0.9, heat: 1, size: Math.random() < 0.25 ? 2 : 1,
      });
    }
  }

  private streaks: { a: number; r: number; v: number; heat: number }[] = [];
  private spawnStreaks() {
    for (let i = 0; i < 320; i++)
      this.streaks.push({ a: Math.random() * Math.PI * 2, r: 2 + Math.random() * 24, v: 0.6 + Math.random() * 1.6, heat: Math.random() });
  }

  // Warp: the page darkens through a dither, star streaks rush outward and
  // stretch, then a white core swells to fill the screen. No reveal: we leave.
  private renderWarp(t: number) {
    const data = this.img.data;
    const dark = Math.min(1, t / 420);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (BAYER[(y & 3) * 4 + (x & 3)] > dark) continue;
        const o = (y * this.w + x) * 4;
        data[o] = 6; data[o + 1] = 6; data[o + 2] = 12; data[o + 3] = 255;
      }
    const k = t / 1000;
    for (const s of this.streaks) {
      const r = s.r * Math.exp(k * 3.2 * s.v);
      const len = 1 + r * Math.min(0.6, k * 0.7);
      const cos = Math.cos(s.a), sin = Math.sin(s.a);
      const idx = s.heat > 0.8 ? 6 : s.heat > 0.55 ? 8 : 9;
      for (let i = 0; i < len; i++) {
        const rr = r - i;
        if (rr < 0) break;
        const px = Math.round(this.ox + cos * rr), py = Math.round(this.oy + sin * rr);
        if (px < 0 || py < 0 || px >= this.w || py >= this.h) continue;
        const c = i < len * 0.35 ? PALETTE[idx] : i < len * 0.7 ? PALETTE[Math.max(3, idx - 2)] : PALETTE[3];
        const o = (py * this.w + px) * 4;
        data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
      }
    }
    // White core: a dithered disc that swells to cover everything.
    const core = t < 650 ? 0 : this.reach * 1.25 * Math.pow((t - 650) / (WARP - 650), 2.2);
    if (core > 0)
      for (let y = 0; y < this.h; y++)
        for (let x = 0; x < this.w; x++) {
          const d = Math.hypot(x - this.ox, y - this.oy);
          if (d > core) continue;
          const edge = 1 - d / Math.max(1, core);
          const idx = edge > 0.12 || BAYER[(y & 3) * 4 + (x & 3)] < edge * 8 ? TOP : 8;
          const c = PALETTE[idx];
          const o = (y * this.w + x) * 4;
          data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
        }
  }

  private spawnEmbers() {
    for (let i = 0; i < 110; i++) {
      this.embers.push({
        x: Math.random() * this.w, y: Math.random() * this.h,
        vx: (Math.random() - 0.5) * 6, vy: -(6 + Math.random() * 18),
        life: 0, max: 0.8 + Math.random() * 1.6, heat: 0.55 + Math.random() * 0.4, size: 1,
      });
    }
  }

  private tick(now: number) {
    const t = now - this.start;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const data = this.img.data;
    data.fill(0);

    if (this.mode === "warp") {
      data.fill(0);
      this.renderWarp(t);
      this.ctx.putImageData(this.img, 0, 0);
      if (t >= WARP && !this.coveredFired) {
        this.coveredFired = true;
        this.onCovered();
      }
      this.raf = requestAnimationFrame(this.tick);
      return;
    }
    const coverEnd = this.mode === "detonate" ? GROW : IMPLODE;
    if (t >= coverEnd && !this.coveredFired) {
      this.coveredFired = true;
      this.onCovered();
    }
    // The reveal waits for the new page and a minimum hold.
    if (this.burnStart < 0 && this.releasedAt >= 0 && t >= Math.max(MIN_HOLD, this.releasedAt)) {
      this.burnStart = t + (this.mode === "detonate" ? COOL : 120);
      this.spawnEmbers();
    }
    if (this.burnStart >= 0 && t >= this.burnStart && !this.revealFired) {
      this.revealFired = true;
      this.onReveal();
    }
    const burn = this.burnStart < 0 ? 0 : Math.max(0, (t - this.burnStart) / BURN);
    // Fire cools toward smoke once the reveal is coming.
    const cool = this.burnStart < 0 ? 0 : Math.min(1, Math.max(0, (t - (this.burnStart - COOL)) / COOL));

    const time = t / 1000;
    const R = this.mode === "detonate" ? this.reach * 1.22 * (1 - Math.pow(1 - Math.min(1, t / GROW), 3)) : 0;
    const implodeP = this.mode === "implode" ? Math.min(1, t / IMPLODE) : 1;
    const flash = this.mode === "detonate" ? Math.max(0, 1 - t / 140) : this.burnStart >= 0 ? Math.max(0, 1 - (t - this.burnStart + 60) / 160) : 0;

    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const dx = x - this.ox, dy = y - this.oy;
        const d = Math.hypot(dx, dy);
        const ang = Math.atan2(dy, dx);
        const turb = noise(ang * 20 + 64, d * 0.35 - time * 26) * 0.6 + noise(x * 0.9 + time * 9, y * 0.9 - time * 22) * 0.4;
        const dither = BAYER[(y & 3) * 4 + (x & 3)];
        let heat = -1; // < 0 means empty

        if (this.mode === "detonate") {
          const front = R * (0.82 + turb * 0.3);
          if (d < front) {
            const r = d / Math.max(1, front);
            // White-hot rim, orange body, smoke pooling in the middle as it ages.
            const age = Math.min(1, t / 1400);
            heat = 0.35 + r * r * 0.65 + (turb - 0.5) * 0.5 - age * 0.25 * (1 - r);
            heat = heat * (1 - cool) + (0.12 + turb * 0.14) * cool;
          } else if (t < 520 && d < front + 3 + R * 0.06) {
            heat = 0.97; // shockwave ring
          }
        } else {
          // Implode: the void closes in from the edges.
          const edge = 1 - d / this.reach;
          const v = edge * 0.7 + turb * 0.3;
          const p = implodeP * 1.05;
          if (v < p) heat = v > p - 0.05 ? 0.62 + turb * 0.2 : 0.1 + turb * 0.12;
        }

        if (heat < 0) continue;

        // Burn-away reveal: a noisy front from the origin outward, with an ember rim.
        if (burn > 0) {
          const v = (d / this.reach) * 0.55 + turb * 0.45;
          const p = burn * 1.12;
          if (v < p - 0.035) continue;
          if (v < p) heat = 0.7 + turb * 0.3;
        }

        heat = Math.max(heat, flash);
        let idx = Math.floor(Math.min(1, Math.max(0, heat)) * (TOP - 1) + dither) + 1;
        if (idx > TOP) idx = TOP;
        const c = PALETTE[idx];
        const o = (y * this.w + x) * 4;
        data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
      }
    }

    this.drawParticles(this.debris, dt, 260, 0.985);
    this.drawParticles(this.embers, dt, -4, 0.99);
    this.ctx.putImageData(this.img, 0, 0);

    const finished = burn >= 1 && this.embers.every((e) => e.life >= e.max);
    if (finished) {
      this.done = true;
      this.onDone();
      return;
    }
    this.raf = requestAnimationFrame(this.tick);
  }

  private coveredFired = false;
  private revealFired = false;

  private drawParticles(list: Particle[], dt: number, gravity: number, drag: number) {
    const data = this.img.data;
    for (const p of list) {
      if (p.life >= p.max) continue;
      p.life += dt;
      p.vx *= drag; p.vy = p.vy * drag + gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const k = 1 - p.life / p.max;
      const flicker = Math.random() < 0.12 ? 0.25 : 0;
      const heat = Math.max(0, p.heat * (0.35 + k * 0.65) - flicker);
      const idx = Math.min(TOP, Math.max(3, Math.round(heat * TOP)));
      const c = PALETTE[idx];
      for (let sy = 0; sy < p.size; sy++)
        for (let sx = 0; sx < p.size; sx++) {
          const px = Math.round(p.x) + sx, py = Math.round(p.y) + sy;
          if (px < 0 || py < 0 || px >= this.w || py >= this.h) continue;
          const o = (py * this.w + px) * 4;
          data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
        }
    }
  }
}

/** A short synthesized boom: a noise burst through a falling low-pass, plus a sub thump. */
export function playBoom(kind: BlastMode) {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ac = new AC();
    const now = ac.currentTime;
    const master = ac.createGain();
    master.gain.value = 0.35;
    master.connect(ac.destination);

    const len = ac.sampleRate * 1.6;
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(kind === "detonate" ? 2400 : 600, now);
    lp.frequency.exponentialRampToValueAtTime(120, now + 1.2);
    const ng = ac.createGain();
    ng.gain.setValueAtTime(kind === "detonate" ? 1 : 0.5, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    if (kind === "warp") {
      // A rising whoosh instead of a boom.
      lp.frequency.cancelScheduledValues(now);
      lp.frequency.setValueAtTime(300, now);
      lp.frequency.exponentialRampToValueAtTime(5000, now + 1.1);
      ng.gain.cancelScheduledValues(now);
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.exponentialRampToValueAtTime(0.6, now + 1.0);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
    }
    src.connect(lp).connect(ng).connect(master);

    const sub = ac.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(kind === "detonate" ? 90 : kind === "warp" ? 70 : 50, now);
    sub.frequency.exponentialRampToValueAtTime(kind === "detonate" ? 32 : kind === "warp" ? 520 : 120, now + (kind === "warp" ? 1.1 : 0.6));
    const sg = ac.createGain();
    sg.gain.setValueAtTime(kind === "warp" ? 0.25 : 0.9, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + (kind === "warp" ? 1.2 : 0.8));
    sub.connect(sg).connect(master);

    src.start(now);
    sub.start(now);
    src.stop(now + 1.6);
    sub.stop(now + 1.3);
    setTimeout(() => ac.close(), 2000);
  } catch {
    // No audio: the blast still plays.
  }
}
