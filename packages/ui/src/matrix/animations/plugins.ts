"use client";

import { AnimationContext, AnimationPlugin } from "../types";
import { noise2D } from "../utils/noise";
import { textToBitmap, fitBitmapToGrid } from "../utils/bitmap";

// Plugins only compute brightness (0–1) per dot into ctx.brightness. Drawing,
// colour, cursor effects and brightness steps happen afterwards in DotMatrix.

function decay(ctx: AnimationContext, rate: number) {
  const b = ctx.brightness;
  for (let i = 0; i < ctx.count; i++) b[i] = b[i] > 0.01 ? b[i] * rate : 0;
}

function writeGrid(ctx: AnimationContext, grid: number[][]) {
  const b = ctx.brightness;
  for (let r = 0; r < ctx.rows; r++) {
    const row = grid[r];
    for (let c = 0; c < ctx.columns; c++) b[r * ctx.columns + c] = row?.[c] ? 1 : 0;
  }
}

// Cache bitmaps per string: text modes ask for the same one every frame.
const bitmapCache = new Map<string, number[][]>();
function bitmapFor(text: string) {
  let bm = bitmapCache.get(text);
  if (!bm) {
    bm = textToBitmap(text);
    if (bitmapCache.size > 64) bitmapCache.clear();
    bitmapCache.set(text, bm);
  }
  return bm;
}

export const wavePlugin: AnimationPlugin = {
  name: "wave",
  update: (ctx) => {
    for (let i = 0; i < ctx.count; i++) {
      const r = Math.floor(i / ctx.columns);
      const c = i % ctx.columns;
      ctx.brightness[i] = 0.5 + 0.5 * Math.sin((r + c) * 0.25 - ctx.time * 5 * ctx.speed);
    }
  },
};

export const noisePlugin: AnimationPlugin = {
  name: "noise",
  update: (ctx) => {
    const scale = ctx.options.noiseScale ?? 0.15;
    const seed = ctx.options.seed ?? 42;
    for (let i = 0; i < ctx.count; i++) {
      const r = Math.floor(i / ctx.columns);
      const c = i % ctx.columns;
      ctx.brightness[i] = 0.5 + 0.5 * noise2D(c * scale, r * scale + ctx.time * ctx.speed, seed);
    }
  },
};

export const sparklePlugin: AnimationPlugin = {
  name: "sparkle",
  update: (ctx) => {
    decay(ctx, 0.88);
    const chance = 0.0006 * ctx.count * ctx.speed;
    for (let k = 0; k < Math.ceil(chance); k++) {
      if (Math.random() < chance) ctx.brightness[Math.floor(Math.random() * ctx.count)] = 1;
    }
  },
};

export const ripplePlugin: AnimationPlugin = {
  name: "ripple",
  init: (ctx) => {
    ctx.options.rippleStart = ctx.time;
  },
  update: (ctx) => {
    decay(ctx, 0.9);
    const cx = ctx.columns / 2;
    const cy = ctx.rows / 2;
    const speed = 12 * ctx.speed;
    const duration = Math.max(ctx.columns, ctx.rows) / speed + 1;
    let elapsed = ctx.time - (ctx.options.rippleStart || 0);
    if (elapsed > duration) {
      if (!ctx.loop) return;
      ctx.options.rippleStart = ctx.time;
      elapsed = 0;
    }
    const radius = elapsed * speed;
    for (let i = 0; i < ctx.count; i++) {
      const dx = (i % ctx.columns) - cx;
      const dy = Math.floor(i / ctx.columns) - cy;
      const diff = Math.abs(Math.sqrt(dx * dx + dy * dy) - radius);
      if (diff < 2) ctx.brightness[i] = Math.max(ctx.brightness[i], 1 - diff / 2);
    }
  },
};

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const snakePlugin: AnimationPlugin = {
  name: "snake",
  init: (ctx) => {
    ctx.options.snakeBody = [0];
    ctx.options.snakeDir = [1, 0];
    ctx.options.lastSnakeMove = ctx.time;
  },
  update: (ctx) => {
    decay(ctx, 0.85);
    const body = ctx.options.snakeBody as number[];
    let dir = ctx.options.snakeDir as [number, number];
    if (ctx.time - (ctx.options.lastSnakeMove || 0) > 0.08 / ctx.speed) {
      ctx.options.lastSnakeMove = ctx.time;
      const headC = body[0] % ctx.columns;
      const headR = Math.floor(body[0] / ctx.columns);
      if (Math.random() < 0.2) {
        const allowed = DIRS.filter(([dc, dr]) => !(dc === -dir[0] && dr === -dir[1]));
        dir = allowed[Math.floor(Math.random() * allowed.length)];
      }
      let nc = headC + dir[0];
      let nr = headR + dir[1];
      if (nc < 0 || nc >= ctx.columns || nr < 0 || nr >= ctx.rows) {
        const valid = DIRS.filter(([dc, dr]) => {
          const tc = headC + dc, tr = headR + dr;
          return tc >= 0 && tc < ctx.columns && tr >= 0 && tr < ctx.rows;
        });
        dir = valid.length ? valid[Math.floor(Math.random() * valid.length)] : [1, 0];
        nc = valid.length ? headC + dir[0] : 0;
        nr = valid.length ? headR + dir[1] : 0;
      }
      ctx.options.snakeDir = dir;
      body.unshift(nr * ctx.columns + nc);
      if (body.length > 12) body.pop();
    }
    body.forEach((idx, k) => {
      if (idx >= 0 && idx < ctx.count) ctx.brightness[idx] = 1 - k / body.length;
    });
  },
};

export const rainPlugin: AnimationPlugin = {
  name: "rain",
  init: (ctx) => {
    ctx.options.rainDrops = Array.from({ length: ctx.columns }, () => -Math.random() * ctx.rows * 2);
  },
  update: (ctx) => {
    decay(ctx, 0.82);
    const drops = ctx.options.rainDrops as number[];
    if (drops.length !== ctx.columns) {
      rainPlugin.init!(ctx);
      return;
    }
    for (let c = 0; c < ctx.columns; c++) {
      drops[c] += ctx.deltaTime * 16 * ctx.speed;
      if (drops[c] > ctx.rows + 6) drops[c] = -Math.random() * ctx.rows;
      const head = Math.floor(drops[c]);
      for (let r = Math.max(0, head - 4); r <= Math.min(ctx.rows - 1, head); r++) {
        const idx = r * ctx.columns + c;
        ctx.brightness[idx] = Math.max(ctx.brightness[idx], 1 - (head - r) / 5);
      }
    }
  },
};

// Text: shows one message; with several, a column wipe hands one to the next.
export const textPlugin: AnimationPlugin = {
  name: "text",
  init: (ctx) => {
    ctx.options.msgIndex = 0;
    ctx.options.msgSince = ctx.time;
  },
  update: (ctx) => {
    const msgs = ctx.messages;
    const hold = 2.6 / ctx.speed;
    const wipe = 0.45 / ctx.speed;
    let idx = ctx.options.msgIndex ?? 0;
    let elapsed = ctx.time - (ctx.options.msgSince ?? ctx.time);
    if (msgs.length > 1 && elapsed > hold + wipe) {
      if (!ctx.loop && idx === msgs.length - 1) elapsed = 0;
      else {
        idx = (idx + 1) % msgs.length;
        ctx.options.msgIndex = idx;
        ctx.options.msgSince = ctx.time;
        elapsed = 0;
      }
    }
    const current = fitBitmapToGrid(bitmapFor(msgs[idx] ?? ""), ctx.rows, ctx.columns);
    if (msgs.length > 1 && elapsed > hold) {
      // Wipe: columns left of the edge show the next message.
      const next = fitBitmapToGrid(bitmapFor(msgs[(idx + 1) % msgs.length]), ctx.rows, ctx.columns);
      const edge = ((elapsed - hold) / wipe) * (ctx.columns + 2);
      for (let r = 0; r < ctx.rows; r++)
        for (let c = 0; c < ctx.columns; c++) {
          const i = r * ctx.columns + c;
          const d = edge - c;
          ctx.brightness[i] = d > 1 ? (next[r][c] ? 1 : 0) : d > 0 ? 1 : current[r][c] ? 1 : 0;
        }
      return;
    }
    writeGrid(ctx, current);
  },
};

// Scroll text: messages march in from the right one after another.
export const scrollTextPlugin: AnimationPlugin = {
  name: "scroll-text",
  init: (ctx) => {
    ctx.options.scrollOffset = ctx.columns;
    ctx.options.lastScrollUpdate = ctx.time;
    ctx.options.msgIndex = 0;
  },
  update: (ctx) => {
    const msgs = ctx.messages;
    let idx = ctx.options.msgIndex ?? 0;
    const width = bitmapFor(msgs[idx] ?? "")[0]?.length || 0;
    let offset = ctx.options.scrollOffset ?? ctx.columns;
    if (ctx.time - (ctx.options.lastScrollUpdate || 0) > 0.06 / ctx.speed) {
      ctx.options.lastScrollUpdate = ctx.time;
      if (offset >= -width) offset--;
      if (offset < -width) {
        const last = idx === msgs.length - 1;
        if (!last || ctx.loop) {
          idx = (idx + 1) % msgs.length;
          offset = ctx.columns;
        }
      }
      ctx.options.scrollOffset = offset;
      ctx.options.msgIndex = idx;
    }
    writeGrid(ctx, fitBitmapToGrid(bitmapFor(msgs[idx] ?? ""), ctx.rows, ctx.columns, offset, "center", "left"));
  },
};

// Clock: HH:MM:SS when it fits, HH:MM when the grid is narrower.
export const clockPlugin: AnimationPlugin = {
  name: "clock",
  update: (ctx) => {
    const now = new Date();
    const p = (n: number) => n.toString().padStart(2, "0");
    const full = `${p(now.getHours())}:${p(now.getMinutes())}:${p(now.getSeconds())}`;
    const str = bitmapFor(full)[0].length <= ctx.columns ? full : full.slice(0, 5);
    writeGrid(ctx, fitBitmapToGrid(bitmapFor(str), ctx.rows, ctx.columns));
  },
};

function bars(ctx: AnimationContext, heightOf: (c: number) => number) {
  for (let c = 0; c < ctx.columns; c++) {
    const lit = Math.round(heightOf(c) * ctx.rows);
    for (let r = 0; r < ctx.rows; r++) ctx.brightness[r * ctx.columns + c] = ctx.rows - 1 - r < lit ? 1 : 0;
  }
}

export const equalizerPlugin: AnimationPlugin = {
  name: "equalizer",
  update: (ctx) => {
    const t = ctx.time * ctx.speed;
    bars(ctx, (c) => 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(c * 0.35 + t * 5) * Math.cos(c * 0.15 - t * 3)));
  },
};

export const audioPlugin: AnimationPlugin = {
  name: "audio",
  update: (ctx) => {
    const an = ctx.audioAnalyser;
    if (!an) return equalizerPlugin.update(ctx);
    const data = new Uint8Array(an.frequencyBinCount);
    an.getByteFrequencyData(data);
    const per = Math.max(1, Math.floor(data.length / ctx.columns));
    bars(ctx, (c) => {
      let sum = 0;
      for (let k = 0; k < per; k++) sum += data[c * per + k] || 0;
      return sum / per / 255;
    });
  },
};

// Image: the sampled image, with a soft shimmer so it still feels lit.
export const imagePlugin: AnimationPlugin = {
  name: "image",
  update: (ctx) => {
    const img = ctx.imageGrid;
    if (!img || img.length !== ctx.count) {
      ctx.brightness.fill(0);
      return;
    }
    for (let i = 0; i < ctx.count; i++) {
      const c = i % ctx.columns;
      const r = Math.floor(i / ctx.columns);
      const shimmer = 0.92 + 0.08 * Math.sin((c - r) * 0.4 - ctx.time * 3 * ctx.speed);
      ctx.brightness[i] = img[i] * shimmer;
    }
  },
};

export const pluginsList = [
  wavePlugin,
  noisePlugin,
  sparklePlugin,
  ripplePlugin,
  snakePlugin,
  rainPlugin,
  textPlugin,
  scrollTextPlugin,
  clockPlugin,
  equalizerPlugin,
  audioPlugin,
  imagePlugin,
];
export default pluginsList;
