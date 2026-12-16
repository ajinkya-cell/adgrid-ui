"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { AnimationContext, DotMatrixProps } from "./types";
import { ANIMATION_PLUGINS } from "./animations";
import { useRAF } from "./hooks/useRAF";

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

type RGBA = [number, number, number, number];

const PANEL_PAD = 16;
const PANEL_STYLE: React.CSSProperties = {
  padding: PANEL_PAD,
  borderRadius: 24,
  background: "rgba(10, 10, 10, 0.4)",
  border: "1px solid #171717",
  boxShadow: "inset 0 2px 4px rgba(0, 0, 0, 0.35)",
};

const LABELS: Record<string, string> = {
  wave: "a diagonal wave",
  noise: "drifting noise",
  sparkle: "random sparkles",
  ripple: "a ripple from the centre",
  snake: "a wandering snake",
  rain: "falling rain",
  clock: "the current time",
  equalizer: "equalizer bars",
  audio: "live audio levels",
  image: "an image",
};

/**
 * LED-style dot matrix drawn on a canvas. Animations write brightness per dot;
 * this component turns that into dots with shape, colour, gradient, brightness
 * steps, glow and cursor effects. Pauses while off screen.
 */
export const DotMatrix: React.FC<DotMatrixProps> = ({
  animation = "wave",
  text = "VOID UI",
  messages,
  image,
  invertImage = false,
  pattern,
  patternB,
  morphProgress = 0,
  rows: rowsProp = 12,
  columns: columnsProp = 40,
  fit = false,
  dotSize = 12,
  gap = 5,
  shape = "circle",
  variant = "bare",
  color = "#e7e5df",
  colorTo,
  gradient = "none",
  inactiveColor,
  inactiveOpacity = 0.07,
  levels = 0,
  glow = true,
  blur = 10,
  cursor = "none",
  cursorRadius = 5,
  speed = 1,
  fps = 45,
  paused = false,
  delay = 0,
  loop = true,
  noiseScale = 0.15,
  seed = 42,
  respectReducedMotion = true,
  time: drivenTime,
  className,
  style,
  ariaLabel,
}) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const glowRef = useRef<HTMLCanvasElement>(null);

  /* ── Grid size: fixed, or measured from the parent when `fit` ── */
  const [fitted, setFitted] = useState<{ cols: number; rows: number } | null>(null);
  useEffect(() => {
    if (!fit) {
      setFitted(null);
      return;
    }
    const el = wrapRef.current?.parentElement;
    if (!el) return;
    const pad = variant === "panel" ? PANEL_PAD * 2 + 2 : 0;
    const measure = () => {
      const w = el.clientWidth - pad;
      const h = el.clientHeight - pad;
      const step = dotSize + gap;
      const cols = Math.max(1, Math.floor((w + gap) / step));
      const rows = h >= dotSize ? Math.max(1, Math.floor((h + gap) / step)) : rowsProp;
      setFitted((prev) => (prev && prev.cols === cols && prev.rows === rows ? prev : { cols, rows }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit, dotSize, gap, rowsProp, variant]);

  const cols = fitted?.cols ?? columnsProp;
  const rows = fitted?.rows ?? rowsProp;
  const count = cols * rows;
  const width = cols * dotSize + (cols - 1) * gap;
  const height = rows * dotSize + (rows - 1) * gap;
  const msgs = messages && messages.length ? messages : [text];

  /* ── Visibility and reduced motion ── */
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.01 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (!respectReducedMotion) {
      setReduced(false);
      return;
    }
    const mq = matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [respectReducedMotion]);

  /* ── Audio input (audio mode only) ── */
  const analyserRef = useRef<AnalyserNode | null>(null);
  useEffect(() => {
    if (animation !== "audio") return;
    let alive = true;
    let stream: MediaStream | null = null;
    let ac: AudioContext | null = null;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (!alive) return stream.getTracks().forEach((t) => t.stop());
        const AC = window.AudioContext || (window as any).webkitAudioContext;
        ac = new AC();
        const an = ac.createAnalyser();
        an.fftSize = 64;
        ac.createMediaStreamSource(stream).connect(an);
        analyserRef.current = an;
      } catch (err) {
        console.warn("DotMatrix: microphone unavailable, showing the equalizer instead.", err);
      }
    })();
    return () => {
      alive = false;
      stream?.getTracks().forEach((t) => t.stop());
      if (ac && ac.state !== "closed") ac.close().catch(() => {});
      analyserRef.current = null;
    };
  }, [animation]);

  /* ── Image sampling (image mode) ── */
  const imageGridRef = useRef<Float32Array | null>(null);
  useEffect(() => {
    imageGridRef.current = null;
    if (animation !== "image" || !image) return;
    let alive = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!alive) return;
      const c = document.createElement("canvas");
      c.width = cols;
      c.height = rows;
      const g = c.getContext("2d", { willReadFrequently: true });
      if (!g) return;
      // Cover: crop the image to the grid's aspect, then sample one pixel per dot.
      const s = Math.max(cols / img.width, rows / img.height);
      const w = img.width * s, h = img.height * s;
      g.drawImage(img, (cols - w) / 2, (rows - h) / 2, w, h);
      try {
        const d = g.getImageData(0, 0, cols, rows).data;
        const out = new Float32Array(cols * rows);
        for (let i = 0; i < out.length; i++) {
          const a = d[i * 4 + 3] / 255;
          const l = ((0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255) * a;
          out[i] = invertImage ? (1 - l) * a : l;
        }
        imageGridRef.current = out;
      } catch (err) {
        console.warn("DotMatrix: the image can't be read (it needs CORS headers).", err);
      }
    };
    img.src = image;
    return () => {
      alive = false;
    };
  }, [animation, image, invertImage, cols, rows]);

  /* ── Pointer ── */
  const pointer = useRef({ x: 0, y: 0, inside: false, strength: 0 });
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || cursor === "none" || reduced) return;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      // Account for CSS scaling of the canvas (e.g. a scaled preview).
      pointer.current.x = ((e.clientX - r.left) / r.width) * width;
      pointer.current.y = ((e.clientY - r.top) / r.height) * height;
      pointer.current.inside = true;
    };
    const leave = () => (pointer.current.inside = false);
    el.addEventListener("pointermove", move, { passive: true });
    el.addEventListener("pointerleave", leave, { passive: true });
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      pointer.current.inside = false;
    };
  }, [cursor, reduced, width, height]);

  /* ── Engine state ── */
  const brightnessRef = useRef<Float32Array>(new Float32Array(0));
  const pluginState = useRef<Record<string, any>>({});
  const pluginKey = useRef("");
  const animTime = useRef(0);
  const colorCache = useRef(new Map<string, RGBA>());

  const parse = (g: CanvasRenderingContext2D, css: string): RGBA => {
    const hit = colorCache.current.get(css);
    if (hit) return hit;
    // Let the canvas normalise any CSS colour, then read it back.
    g.fillStyle = "#000";
    g.fillStyle = css;
    const v = String(g.fillStyle);
    let out: RGBA = [0, 0, 0, 1];
    if (v.startsWith("#")) out = [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16), 1];
    else {
      const m = v.match(/[\d.]+/g);
      if (m) out = [+m[0], +m[1], +m[2], m[3] !== undefined ? +m[3] : 1];
    }
    if (colorCache.current.size > 32) colorCache.current.clear();
    colorCache.current.set(css, out);
    return out;
  };

  const frozen = paused || (reduced && drivenTime === undefined);

  const renderFrame = (time: number, dt: number, advance: boolean) => {
    const canvas = canvasRef.current;
    const g = canvas?.getContext("2d");
    if (!canvas || !g) return;

    if (brightnessRef.current.length !== count) brightnessRef.current = new Float32Array(count);
    const B = brightnessRef.current;
    const plugin = ANIMATION_PLUGINS[animation];

    pluginState.current.noiseScale = noiseScale;
    pluginState.current.seed = seed;

    const ctx: AnimationContext = {
      count,
      rows,
      columns: cols,
      time: Math.max(0, time - delay),
      deltaTime: dt,
      speed,
      text: msgs[0],
      messages: msgs,
      loop,
      audioAnalyser: analyserRef.current,
      options: pluginState.current,
      brightness: B,
      imageGrid: imageGridRef.current,
    };

    // A new animation or grid size starts the plugin fresh.
    const key = `${animation}:${cols}x${rows}`;
    if (pluginKey.current !== key) {
      const prev = ANIMATION_PLUGINS[pluginKey.current.split(":")[0]];
      prev?.cleanup?.(ctx);
      pluginState.current = { noiseScale, seed };
      ctx.options = pluginState.current;
      B.fill(0);
      pluginKey.current = key;
      plugin?.init?.(ctx);
    }

    if (time < delay) B.fill(0);
    else if (advance && plugin) plugin.update(ctx);

    if (pattern) {
      for (let r = 0; r < Math.min(rows, pattern.length); r++)
        for (let c = 0; c < Math.min(cols, pattern[r].length); c++) {
          const a = pattern[r][c];
          const b = patternB?.[r]?.[c] ?? a;
          B[r * cols + c] = a + (b - a) * morphProgress;
        }
    }

    draw(g, canvas, B);
  };

  const draw = (g: CanvasRenderingContext2D, canvas: HTMLCanvasElement, B: Float32Array) => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.round(width * dpr), ph = Math.round(height * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, height);

    const lit = parse(g, color);
    const to = colorTo ? parse(g, colorTo) : lit;
    const off: RGBA | null =
      inactiveColor === "transparent" ? null : inactiveColor ? parse(g, inactiveColor) : inactiveOpacity > 0 ? [lit[0], lit[1], lit[2], inactiveOpacity] : null;
    const useGrad = gradient !== "none" && !!colorTo;

    // Cursor strength eases in and out so leaving doesn't snap.
    const p = pointer.current;
    const target = cursor !== "none" && p.inside ? 1 : 0;
    p.strength += (target - p.strength) * 0.18;
    if (Math.abs(target - p.strength) < 0.002) p.strength = target;
    const k = p.strength;
    const step = dotSize + gap;
    const half = dotSize / 2;
    const R = Math.max(1, cursorRadius);
    const steps = levels >= 2 ? levels - 1 : 0;
    const round = Math.min(half, dotSize * 0.3);

    const dot = (x: number, y: number) => {
      if (shape === "circle") {
        g.beginPath();
        g.arc(x + half, y + half, half, 0, Math.PI * 2);
        g.fill();
      } else if (shape === "square") g.fillRect(x, y, dotSize, dotSize);
      else if (shape === "rounded") {
        g.beginPath();
        if (g.roundRect) g.roundRect(x, y, dotSize, dotSize, round);
        else g.rect(x, y, dotSize, dotSize);
        g.fill();
      } else {
        g.beginPath();
        g.moveTo(x + half, y);
        g.lineTo(x + dotSize, y + half);
        g.lineTo(x + half, y + dotSize);
        g.lineTo(x, y + half);
        g.closePath();
        g.fill();
      }
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        let b = B[i] || 0;
        let x = c * step;
        let y = r * step;

        if (k > 0) {
          const dx = (x + half - p.x) / step;
          const dy = (y + half - p.y) / step;
          const d = Math.sqrt(dx * dx + dy * dy);
          let f = Math.max(0, 1 - d / R);
          f = f * f * (3 - 2 * f);
          if (cursor === "spotlight") b = Math.max(b, f * k);
          else if (cursor === "reveal") b *= 1 - k + k * (0.08 + 0.92 * f);
          else if (cursor === "repel" && d > 0.001) {
            const push = f * f * R * 0.45 * step * k;
            x += (dx / d) * push;
            y += (dy / d) * push;
            b = Math.min(1, b + f * 0.25 * k);
          }
        }
        if (steps) b = Math.round(b * steps) / steps;

        // Colour for this dot.
        let rr = lit[0], gg = lit[1], bb = lit[2];
        if (useGrad) {
          let t = 0;
          if (gradient === "horizontal") t = cols > 1 ? c / (cols - 1) : 0;
          else if (gradient === "vertical") t = rows > 1 ? r / (rows - 1) : 0;
          else if (gradient === "diagonal") t = ((cols > 1 ? c / (cols - 1) : 0) + (rows > 1 ? r / (rows - 1) : 0)) / 2;
          else if (gradient === "radial") {
            const ex = cols > 1 ? (c / (cols - 1)) * 2 - 1 : 0;
            const ey = rows > 1 ? (r / (rows - 1)) * 2 - 1 : 0;
            t = Math.min(1, Math.sqrt(ex * ex + ey * ey) / Math.SQRT2);
          } else t = 1 - b; // brightness: dim dots lean to colorTo
          rr = lit[0] + (to[0] - lit[0]) * t;
          gg = lit[1] + (to[1] - lit[1]) * t;
          bb = lit[2] + (to[2] - lit[2]) * t;
        }

        if (off && b < 0.999) {
          const tint = !inactiveColor && useGrad && gradient !== "brightness";
          g.fillStyle = tint
            ? `rgba(${rr | 0},${gg | 0},${bb | 0},${off[3]})`
            : `rgba(${off[0]},${off[1]},${off[2]},${off[3]})`;
          dot(x, y);
        }
        if (b > 0.004) {
          g.fillStyle = `rgba(${rr | 0},${gg | 0},${bb | 0},${(b * lit[3]).toFixed(3)})`;
          dot(x, y);
        }
      }
    }

    // Glow: the frame again on a blurred canvas underneath.
    const gc = glowRef.current;
    if (glow && gc) {
      if (gc.width !== pw || gc.height !== ph) {
        gc.width = pw;
        gc.height = ph;
      }
      const gg2 = gc.getContext("2d");
      if (gg2) {
        gg2.clearRect(0, 0, pw, ph);
        gg2.drawImage(canvas, 0, 0);
      }
    }
  };

  // Main loop. Runs while visible; when frozen it keeps drawing only for the cursor.
  const loopActive = visible && drivenTime === undefined && (!frozen || (cursor !== "none" && !reduced));
  useRAF(
    (_t, dt) => {
      if (!frozen) animTime.current += dt;
      renderFrame(animTime.current, dt, !frozen);
    },
    loopActive,
    fps,
  );

  // Driven time, or a still frame when paused / reduced motion: draw after each render.
  const lastDriven = useRef<number | null>(null);
  useIsoLayoutEffect(() => {
    if (drivenTime !== undefined) {
      const dt = lastDriven.current === null ? 1 / fps : Math.max(0, drivenTime - lastDriven.current);
      lastDriven.current = drivenTime;
      renderFrame(drivenTime, dt, true);
      return;
    }
    if (frozen && !loopActive) {
      // A still that shows something: step the plugin to ~1.2s once if it hasn't run.
      if (animTime.current === 0) {
        for (let t = 0; t <= 1.2; t += 1 / 30) renderFrame(delay + t, 1 / 30, true);
        animTime.current = delay + 1.2;
      } else renderFrame(animTime.current, 0, false);
    }
  });

  const label =
    ariaLabel ??
    (animation === "text" || animation === "scroll-text" ? msgs.join(", ") : `Dot matrix showing ${LABELS[animation] ?? animation}`);

  return (
    <div
      ref={wrapRef}
      role="img"
      aria-label={label}
      className={className}
      style={{
        position: "relative",
        display: fit ? "grid" : "inline-grid",
        placeItems: "center",
        width: fit ? "100%" : undefined,
        height: fit ? "100%" : undefined,
        ...(variant === "panel" ? PANEL_STYLE : null),
        ...style,
      }}
    >
      {glow && (
        <canvas
          ref={glowRef}
          aria-hidden="true"
          style={{
            gridArea: "1 / 1",
            width,
            height,
            filter: `blur(${Math.max(1, blur / 2)}px)`,
            opacity: 0.9,
            pointerEvents: "none",
          }}
        />
      )}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{ gridArea: "1 / 1", width, height, position: "relative" }}
      />
    </div>
  );
};

export default DotMatrix;
