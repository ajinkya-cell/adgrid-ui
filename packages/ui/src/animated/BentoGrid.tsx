"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Search, CornerDownLeft } from "lucide-react";
import {
  ReactOriginal,
  NextjsOriginal,
  TypescriptOriginal,
  TailwindcssOriginal,
  NodejsOriginal,
  DockerOriginal,
  PythonOriginal,
  PostgresqlOriginal,
  RedisOriginal,
  GraphqlPlain,
  GithubOriginal,
  GoOriginal,
  RustOriginal,
  PrismaOriginal,
  VitejsOriginal,
  SvelteOriginal,
  VuejsOriginal,
  MongodbOriginal,
  KubernetesOriginal,
  TerraformOriginal,
  BunOriginal,
  DenojsOriginal,
  ExpressOriginal,
  SupabaseOriginal,
  SqliteOriginal,
  AstroOriginal,
  CloudflareOriginal,
  FirebaseOriginal,
  NginxOriginal,
  MysqlOriginal,
  RabbitmqOriginal,
  ApachekafkaOriginal,
  FigmaOriginal,
} from "devicons-react";
import { cn } from "../lib/utils";

/*
 * Bento Grid — a feature section made of faux product UI, in the void-ui material.
 *
 * The frame is the system's: raised tiles (top-lit bevel, prismatic top edge,
 * long soft drop), a recessed tray cut into each tile as its "screen", wells for
 * anything that holds a value and a popout for the one selected thing.
 *
 * The contents follow stageshow's bento rules: one hero, not every tile is UI,
 * neighbours of different kinds, copy outside the picture, window chrome once,
 * and each tile plays one small beat, once, as it scrolls into view.
 *
 *   Tile        Kind        The one thing                      Moves
 *   Deploy      Hero UI     `git push` resolving to Ready      lines print, build bar fills, card rises
 *   Latency     Stat        "38ms" at the p50                  counts down, histogram grows
 *   Command     Component   ⌘K with "add redis" typed          types, selection rises onto Redis
 *   Edge        Diagram     a primary and six replicas         arcs draw out, replicas light
 *   Autoscale   Object      a machined dial                    knob turns 2 → 24, ticks light
 *   Stack       Collection  keycaps of every tool              rows drift apart, colour on hover
 *   Rollback    Component   the deploy scrubber                handle slides back past the failed build
 */

export type BentoIconType =
  | "nextjs"
  | "github"
  | "express"
  | "react"
  | "typescript"
  | "tailwind"
  | "redis"
  | "postgres"
  | "graphql"
  | "nodejs"
  | "python"
  | "docker";

export type BentoGridVariant = "beveled" | "radiant";

export interface BentoGridItemProps {
  /** Bold lead of the tile's copy. */
  title?: string;
  /** Grey continuation, set at the same size as the title. */
  description?: string;
  className?: string;
  /** Optional brand mark in a socket above the copy. */
  icon?: BentoIconType;
  variant?: BentoGridVariant;
  /** Set false to place the picture straight on the tile instead of in a recessed tray. */
  tray?: boolean;
  /** The picture: one of the Bento* visuals, or your own. */
  children?: React.ReactNode;
}

export interface BentoGridProps {
  children: React.ReactNode;
  variant?: BentoGridVariant;
  className?: string;
}

export interface BentoVisualProps {
  /** Milliseconds to wait after the tile scrolls into view before it plays. */
  delay?: number;
}

/* ------------------------------------------------------------------ */
/* Shared plumbing                                                     */
/* ------------------------------------------------------------------ */

const StyleContext = createContext(false);
const VariantContext = createContext<BentoGridVariant | undefined>(undefined);

function BentoStyles() {
  return <style dangerouslySetInnerHTML={{ __html: CSS }} />;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** Turns true once, `delay` ms after the element is 35% in view. */
function useInView<T extends Element>(delay = 0) {
  const ref = useRef<T>(null);
  const [on, setOn] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) {
      setOn(true);
      return;
    }
    const el = ref.current;
    if (!el) return;
    let t = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        t = window.setTimeout(() => setOn(true), delay);
      },
      { threshold: 0.35 }
    );
    io.observe(el);
    return () => {
      io.disconnect();
      window.clearTimeout(t);
    };
  }, [delay, reduced]);
  return [ref, on] as const;
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** A number that eases from `from` to `to` once `on` turns true. */
function useTween(on: boolean, from: number, to: number, duration = 1200, wait = 0) {
  const [value, setValue] = useState(from);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!on) {
      setValue(from);
      return;
    }
    if (reduced) {
      setValue(to);
      return;
    }
    let raf = 0;
    let start = 0;
    const timer = window.setTimeout(() => {
      const tick = (now: number) => {
        if (!start) start = now;
        const p = Math.min(1, (now - start) / duration);
        setValue(from + (to - from) * easeOut(p));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, wait);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [on, from, to, duration, wait, reduced]);
  return value;
}

/** Reveals `text` one character at a time once `on` turns true. */
function useTyped(on: boolean, text: string, speed = 75, wait = 0) {
  const [count, setCount] = useState(0);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!on) {
      setCount(0);
      return;
    }
    if (reduced) {
      setCount(text.length);
      return;
    }
    let i = 0;
    let iv = 0;
    const timer = window.setTimeout(() => {
      iv = window.setInterval(() => {
        i += 1;
        setCount(i);
        if (i >= text.length) window.clearInterval(iv);
      }, speed);
    }, wait);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(iv);
    };
  }, [on, text, speed, wait, reduced]);
  return text.slice(0, count);
}

const vars = (v: Record<string, string | number>) => v as React.CSSProperties;

/* ------------------------------------------------------------------ */
/* Grid and tile                                                       */
/* ------------------------------------------------------------------ */

export function BentoGrid({ children, variant, className }: BentoGridProps) {
  return (
    <StyleContext.Provider value={true}>
      <VariantContext.Provider value={variant}>
        <BentoStyles />
        <div className={cn("vb-grid grid w-full max-w-7xl mx-auto grid-cols-1 md:grid-cols-12 gap-3.5 p-3", className)}>
          {children}
        </div>
      </VariantContext.Provider>
    </StyleContext.Provider>
  );
}

export function BentoGridItem({
  title,
  description,
  className,
  icon,
  variant: variantProp,
  tray = true,
  children,
}: BentoGridItemProps) {
  const hasStyles = useContext(StyleContext);
  const gridVariant = useContext(VariantContext);
  const variant = variantProp ?? gridVariant ?? "beveled";
  const tileRef = useRef<HTMLElement>(null);

  // The radiant spotlight writes straight to CSS variables: no re-render per mouse move.
  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const el = tileRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--vb-mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--vb-my", `${e.clientY - rect.top}px`);
  };

  return (
    <section
      ref={tileRef}
      data-variant={variant}
      onMouseMove={variant === "radiant" ? handleMouseMove : undefined}
      className={cn("vb-tile group", className)}
    >
      {!hasStyles && <BentoStyles />}
      <span className="vb-tile__edge" aria-hidden />
      {variant === "radiant" && <span className="vb-tile__spot" aria-hidden />}

      {(title || description || icon) && (
        <div className="vb-copy">
          {icon && (
            <span className="vb-copy__icon">
              <BentoBrandIcon icon={icon} />
            </span>
          )}
          {(title || description) && (
            <p className="vb-copy__text">
              {title && <b>{title}</b>} {description}
            </p>
          )}
        </div>
      )}

      {children && (
        <div className={cn("vb-pic", tray ? "vb-pic--tray" : "vb-pic--bare")}>{children}</div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Deploy (hero UI): the only window in the grid                       */
/* ------------------------------------------------------------------ */

export interface BentoDeployProps extends BentoVisualProps {
  repo?: string;
  url?: string;
  commit?: string;
}

export function BentoDeploy({ delay = 0, repo = "acme/web", url = "acme.app", commit = "4f2a91c" }: BentoDeployProps) {
  const [ref, on] = useInView<HTMLDivElement>(delay + 250);
  const routes = Math.round(useTween(on, 0, 14, 1300, 1500));
  const built = routes >= 14;

  return (
    <div ref={ref} className="vb-deploy" data-on={on || undefined} data-built={built || undefined}>
      <div className="vb-win">
        <div className="vb-win__bar">
          <span className="vb-lights" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span className="vb-win__title">web — zsh</span>
        </div>
        <div className="vb-term">
          <div className="vb-line vb-line--prompt" style={vars({ "--i": 0 })}>
            <span className="vb-path">~/web</span>
            <span className="vb-sigil">❯</span>
            <span className="vb-cmdtext">git push origin main</span>
          </div>
          <div className="vb-line" style={vars({ "--i": 1 })}>
            <span className="vb-mark">✓</span>
            <span className="vb-dim">Cloned</span> {repo}
          </div>
          <div className="vb-line" style={vars({ "--i": 2 })}>
            <span className="vb-mark">✓</span>
            <span className="vb-dim">Installed</span> 812 packages
            <span className="vb-dim vb-line__time">3.1s</span>
          </div>
          <div className="vb-line vb-line--build" style={vars({ "--i": 3 })}>
            <span className="vb-mark">{built ? "✓" : <span className="vb-spin" />}</span>
            <span className="vb-dim">Building</span>
            <span className="vb-meter">
              <span className="vb-meter__fill" style={{ transform: `scaleX(${routes / 14})` }} />
            </span>
            <span className="vb-tnum">
              {String(routes).padStart(2, " ")}
              <span className="vb-dim">/14</span>
              <span className="vb-dim vb-routes"> routes</span>
            </span>
          </div>
          <div className="vb-line vb-line--late" style={vars({ "--i": 4 })}>
            <span className="vb-mark">✓</span>
            <span className="vb-dim">Bundled for</span> 86 edge regions
          </div>
          <div className="vb-line vb-line--late vb-line--ready" style={vars({ "--i": 5 })}>
            <span className="vb-mark">
              <span className="vb-dot vb-dot--ok" />
            </span>
            Ready <span className="vb-dim">in 41s</span>
          </div>
          <div className="vb-line vb-line--late vb-line--prompt" style={vars({ "--i": 6 })}>
            <span className="vb-path">~/web</span>
            <span className="vb-sigil">❯</span>
            <span className="vb-caret" />
          </div>
        </div>
      </div>

      <div className="vb-sat">
        <div className="vb-sat__head">
          <span>Production</span>
          <span className="vb-badge">
            <span className="vb-dot vb-dot--ok" />
            Live
          </span>
        </div>
        <div className="vb-sat__url">{url}</div>
        <div className="vb-sat__meta">main · {commit}</div>
        <div className="vb-sat__actions">
          <span className="vb-btn vb-btn--raised">Logs</span>
          <span className="vb-btn vb-btn--popout">Visit</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Latency (stat): one number at display size                          */
/* ------------------------------------------------------------------ */

// Cold starts by bucket: a long-tailed distribution peaking early
const HIST = Array.from({ length: 30 }, (_, i) => {
  const x = (i + 1) / 5.2;
  return Math.max(0.06, Math.min(1, x * Math.exp(1 - x) * (0.9 + 0.1 * Math.sin(i * 2.3))));
});
const P50 = 4;

export interface BentoLatencyProps extends BentoVisualProps {
  value?: number;
  unit?: string;
  label?: string;
}

export function BentoLatency({ delay = 0, value = 38, unit = "ms", label = "p50 cold start · 86 regions" }: BentoLatencyProps) {
  const [ref, on] = useInView<HTMLDivElement>(delay + 250);
  const n = Math.round(useTween(on, 240, value, 1400));
  return (
    <div ref={ref} className="vb-stat" data-on={on || undefined}>
      <div className="vb-stat__num">
        <span className="vb-tnum">{n}</span>
        <span className="vb-stat__unit">{unit}</span>
      </div>
      <div className="vb-stat__label">{label}</div>
      <div className="vb-hist">
        <div className="vb-hist__bars">
          {HIST.map((h, i) => (
            <span
              key={i}
              className="vb-hist__bar"
              data-p50={i === P50 || undefined}
              style={vars({ "--h": `${Math.round(h * 100)}%`, "--i": i })}
            />
          ))}
        </div>
        <div className="vb-hist__axis">
          <span>0</span>
          <span>250ms</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Command (component): the ⌘K palette                                 */
/* ------------------------------------------------------------------ */

export interface BentoCommandProps extends BentoVisualProps {
  query?: string;
}

const CMD_ROWS = [
  { icon: <PostgresqlOriginal size={16} />, name: "PostgreSQL", meta: "Database" },
  { icon: <RedisOriginal size={16} />, name: "Redis", meta: "Cache and queues" },
  { icon: <MongodbOriginal size={16} />, name: null, meta: null },
];

export function BentoCommand({ delay = 0, query = "add redis" }: BentoCommandProps) {
  const [ref, on] = useInView<HTMLDivElement>(delay + 350);
  const typed = useTyped(on, query, 80, 200);
  const done = typed.length === query.length && on;
  const selected = done ? 1 : 0;

  return (
    <div ref={ref} className="vb-cmdk" data-on={on || undefined}>
      <div className="vb-pop">
        <div className="vb-field">
          <Search size={15} strokeWidth={2} className="vb-field__glyph" />
          <span className="vb-field__text">
            {typed || <span className="vb-field__ph">Search or run a command</span>}
            {on && <span className="vb-caret vb-caret--field" />}
          </span>
          <span className="vb-kbd">esc</span>
        </div>
        <div className="vb-group">Integrations</div>
        <div className="vb-rows" style={vars({ "--sel": selected })}>
          <span className="vb-rows__hl" aria-hidden />
          {CMD_ROWS.map((row, i) => (
            <div key={i} className="vb-row" data-selected={i === selected || undefined}>
              <span className="vb-row__icon">{row.icon}</span>
              {row.name ? (
                <>
                  <span className="vb-row__name">{row.name}</span>
                  <span className="vb-row__meta">{row.meta}</span>
                </>
              ) : (
                <span className="vb-bar" style={{ width: "38%" }} />
              )}
              {row.name && (
                <span className="vb-kbd vb-row__kbd">
                  <CornerDownLeft size={11} strokeWidth={2.25} />
                </span>
              )}
            </div>
          ))}
        </div>
        <div className="vb-group">Actions</div>
        <div className="vb-row vb-row--filler">
          <span className="vb-row__icon" />
          <span className="vb-bar" style={{ width: "46%" }} />
        </div>
        <div className="vb-row vb-row--filler">
          <span className="vb-row__icon" />
          <span className="vb-bar" style={{ width: "30%" }} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Edge (diagram): a primary and its replicas                          */
/* ------------------------------------------------------------------ */

const PRIMARY = { id: "iad1", x: 32, y: 50 };
// `label` puts the name where its own arc doesn't cross it
const REPLICAS: { id: string; x: number; y: number; label?: "above" | "below" }[] = [
  { id: "sfo1", x: 12, y: 30, label: "above" },
  { id: "gru1", x: 38, y: 84 },
  { id: "lhr1", x: 54, y: 18 },
  { id: "fra1", x: 66, y: 42 },
  { id: "sin1", x: 80, y: 62 },
  { id: "syd1", x: 88, y: 82, label: "below" },
];

function arcPath(a: { x: number; y: number }, b: { x: number; y: number }) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  return `M${a.x} ${a.y} Q${mx} ${my - d * 0.28} ${b.x} ${b.y}`;
}

export function BentoEdgeMap({ delay = 0 }: BentoVisualProps) {
  const [ref, on] = useInView<HTMLDivElement>(delay + 300);
  // Arcs are drawn in pixels so dashes and stroke widths stay true at any tile size.
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  const px = (p: { x: number; y: number }) => ({ x: (p.x / 100) * size.w, y: (p.y / 100) * size.h });
  return (
    <div ref={ref} className="vb-map" data-on={on || undefined}>
      {size.w > 0 && (
        <svg className="vb-map__lines" width={size.w} height={size.h} aria-hidden>
          {REPLICAS.map((r, i) => (
            <g key={r.id} style={vars({ "--i": i })}>
              <path d={arcPath(px(PRIMARY), px(r))} className="vb-arc" />
              <path d={arcPath(px(PRIMARY), px(r))} className="vb-arc vb-arc--lit" pathLength={1} />
            </g>
          ))}
        </svg>
      )}
      <span className="vb-node vb-node--primary" style={{ left: `${PRIMARY.x}%`, top: `${PRIMARY.y}%` }}>
        <span className="vb-node__dot" />
        <span className="vb-node__label">
          {PRIMARY.id} <span className="vb-node__role">primary</span>
        </span>
      </span>
      {REPLICAS.map((r, i) => (
        <span
          key={r.id}
          className="vb-node"
          data-label={r.label}
          style={{ left: `${r.x}%`, top: `${r.y}%`, ...vars({ "--i": i }) }}
        >
          <span className="vb-node__dot" />
          <span className="vb-node__label">{r.id}</span>
        </span>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Autoscale (object): a machined dial                                 */
/* ------------------------------------------------------------------ */

const DIAL_MAX = 32;
const SWEEP = 270;

export interface BentoAutoscaleProps extends BentoVisualProps {
  from?: number;
  to?: number;
}

export function BentoAutoscale({ delay = 0, from = 2, to = 24 }: BentoAutoscaleProps) {
  const [ref, on] = useInView<HTMLDivElement>(delay + 300);
  const v = useTween(on, from, to, 1800);
  const angle = -SWEEP / 2 + (v / DIAL_MAX) * SWEEP;

  return (
    <div ref={ref} className="vb-dial-wrap" data-on={on || undefined}>
      <div className="vb-dial">
        {Array.from({ length: DIAL_MAX + 1 }, (_, i) => (
          <span
            key={i}
            className="vb-tick"
            data-major={i % 4 === 0 || undefined}
            data-lit={i <= v + 0.01 || undefined}
            style={vars({ "--a": `${-SWEEP / 2 + (i / DIAL_MAX) * SWEEP}deg` })}
          />
        ))}
        <span className="vb-dial__min">{from}</span>
        <span className="vb-dial__max">{DIAL_MAX}</span>
        <div className="vb-dial__socket">
          <div className="vb-knob" style={{ transform: `rotate(${angle}deg)` }}>
            <span className="vb-knob__notch" />
          </div>
        </div>
      </div>
      <div className="vb-readout">
        <span className="vb-readout__value vb-tnum">{Math.round(v)}</span>
        <span className="vb-readout__unit">instances</span>
        <span className="vb-readout__sep" />
        <span className="vb-readout__unit">CPU</span>
        <span className="vb-readout__cpu vb-tnum">{Math.round(92 - (v - from) * 1.4)}%</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stack (collection): keycaps bleeding off both sides                 */
/* ------------------------------------------------------------------ */

type Key = { el: React.ReactNode; dark?: boolean; popout?: boolean; name: string };
const K = (name: string, El: React.ComponentType<{ size?: number }>, opts: Partial<Key> = {}): Key => ({
  name,
  el: <El size={26} />,
  ...opts,
});

const KEY_ROWS: Key[][] = [
  [
    K("Go", GoOriginal),
    K("React", ReactOriginal),
    K("TypeScript", TypescriptOriginal),
    K("Tailwind CSS", TailwindcssOriginal),
    K("Node.js", NodejsOriginal),
    K("Docker", DockerOriginal),
    K("Python", PythonOriginal),
    K("PostgreSQL", PostgresqlOriginal),
    K("Redis", RedisOriginal),
    K("Firebase", FirebaseOriginal),
    K("Nginx", NginxOriginal),
  ],
  [
    K("GraphQL", GraphqlPlain),
    K("GitHub", GithubOriginal, { dark: true }),
    K("Rust", RustOriginal, { dark: true }),
    K("Prisma", PrismaOriginal, { dark: true }),
    K("Vite", VitejsOriginal),
    K("Next.js", NextjsOriginal, { popout: true }),
    K("Svelte", SvelteOriginal),
    K("Vue", VuejsOriginal),
    K("MongoDB", MongodbOriginal),
    K("MySQL", MysqlOriginal),
    K("Figma", FigmaOriginal),
  ],
  [
    K("Kubernetes", KubernetesOriginal),
    K("Terraform", TerraformOriginal),
    K("Bun", BunOriginal),
    K("Deno", DenojsOriginal, { dark: true }),
    K("Express", ExpressOriginal, { dark: true }),
    K("Supabase", SupabaseOriginal),
    K("SQLite", SqliteOriginal),
    K("Astro", AstroOriginal, { dark: true }),
    K("Cloudflare", CloudflareOriginal),
    K("RabbitMQ", RabbitmqOriginal),
    K("Kafka", ApachekafkaOriginal, { dark: true }),
  ],
];

const ALL_KEYS = KEY_ROWS.flat().map((k) => k.name);

export interface BentoStackProps extends BentoVisualProps {
  /** Milliseconds between key presses once the keys are in. 0 turns the typing off. */
  typing?: number;
}

export function BentoStack({ delay = 0, typing = 620 }: BentoStackProps) {
  const [ref, on] = useInView<HTMLDivElement>(delay + 250);
  const reduced = useReducedMotion();
  // Keys that are down, and keys still lit from a recent press.
  const [down, setDown] = useState<string | null>(null);
  const [lit, setLit] = useState<string[]>([]);

  useEffect(() => {
    if (!on || reduced || !typing) return;
    let last = "";
    const timers: number[] = [];
    const press = () => {
      if (document.hidden) return;
      let name = last;
      while (name === last) name = ALL_KEYS[Math.floor(Math.random() * ALL_KEYS.length)];
      last = name;
      setDown(name);
      setLit((l) => [...l.filter((n) => n !== name), name].slice(-3));
      timers.push(window.setTimeout(() => setDown((d) => (d === name ? null : d)), 170));
      timers.push(window.setTimeout(() => setLit((l) => l.filter((n) => n !== name)), 1500));
    };
    // Wait for the keys to finish rising in before typing starts.
    const start = window.setTimeout(() => {
      press();
      timers.push(window.setInterval(press, typing));
    }, 1300);
    return () => {
      window.clearTimeout(start);
      timers.forEach((t) => {
        window.clearTimeout(t);
        window.clearInterval(t);
      });
    };
  }, [on, reduced, typing]);

  let index = 0;
  return (
    <div ref={ref} className="vb-stack" data-on={on || undefined}>
      {KEY_ROWS.map((row, r) => (
        <div
          key={r}
          className="vb-keyrow"
          style={vars({ "--dir": r % 2 ? 1 : -1, "--off": `${[-36, 0, -60][r]}px` })}
        >
          {row.map((k, c) => (
            <span
              key={k.name}
              className="vb-key"
              title={k.name}
              data-dark={k.dark || undefined}
              data-popout={k.popout || undefined}
              data-down={down === k.name || undefined}
              data-lit={lit.includes(k.name) || undefined}
              style={vars({ "--k": index++, "--c": Math.abs(c - 5) + r })}
            >
              <span className="vb-key__glyph">{k.el}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Rollback (component): the deploy scrubber                           */
/* ------------------------------------------------------------------ */

// One bar per deploy over 30 days: build time, varied, with a quiet weekend
const DEPLOYS = Array.from({ length: 44 }, (_, i) => {
  const base = 0.42 + 0.26 * Math.sin(i * 0.41) * Math.cos(i * 0.13) + 0.2 * Math.sin(i * 1.9);
  const quiet = i > 12 && i < 18 ? 0.5 : 1;
  return Math.max(0.14, Math.min(1, base * quiet + 0.1));
});
const FAILED = 36;
const TARGET = 35;

export function BentoRollback({ delay = 0 }: BentoVisualProps) {
  const [ref, on] = useInView<HTMLDivElement>(delay + 300);
  const last = DEPLOYS.length - 1;
  const at = on ? TARGET : last;

  return (
    <div ref={ref} className="vb-rb" data-on={on || undefined}>
      <div className="vb-rb__head">
        <span className="vb-rb__label">Serving</span>
        <span className="vb-roll">
          <span className="vb-roll__track">
            <span>#2492 · now</span>
            <span>#2483 · Dec 9, 14:02</span>
          </span>
        </span>
        <span className="vb-badge vb-rb__badge">
          <span className="vb-dot vb-dot--ok" />
          Rolled back
        </span>
      </div>
      <div className="vb-track" style={vars({ "--n": DEPLOYS.length })}>
        {DEPLOYS.map((h, i) => (
          <span
            key={i}
            className="vb-track__bar"
            data-after={i > TARGET || undefined}
            data-failed={i === FAILED || undefined}
            style={{ height: `${Math.round(h * 100)}%` }}
          />
        ))}
        <span className="vb-flag" style={vars({ "--at": FAILED })}>
          <span className="vb-dot vb-dot--bad" />
          Build failed
        </span>
        <span className="vb-handle" style={vars({ "--at": at })} />
      </div>
      <div className="vb-axis">
        <span>Nov 12</span>
        <span>Nov 26</span>
        <span>Today</span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Brand icon (kept from the first version)                            */
/* ------------------------------------------------------------------ */

function BentoBrandIcon({ icon }: { icon: BentoIconType }) {
  const size = 18;
  switch (icon) {
    case "nextjs":
      return <NextjsOriginal size={size} />;
    case "github":
      return <GithubOriginal size={size} className="vb-invert" />;
    case "express":
      return <ExpressOriginal size={size} className="vb-invert" />;
    case "react":
      return <ReactOriginal size={size} />;
    case "typescript":
      return <TypescriptOriginal size={size} />;
    case "tailwind":
      return <TailwindcssOriginal size={size} />;
    case "redis":
      return <RedisOriginal size={size} />;
    case "postgres":
      return <PostgresqlOriginal size={size} />;
    case "graphql":
      return <GraphqlPlain size={size} />;
    case "nodejs":
      return <NodejsOriginal size={size} />;
    case "python":
      return <PythonOriginal size={size} />;
    case "docker":
    default:
      return <DockerOriginal size={size} />;
  }
}

/* ------------------------------------------------------------------ */
/* Styles: void-ui canonical values only                               */
/* ------------------------------------------------------------------ */

const CSS = `
.vb-tile {
  --vb-raised: linear-gradient(180deg, #1b1b1d 0%, #151516 100%);
  --vb-raised-hover: linear-gradient(180deg, #1f1f21 0%, #18181a 100%);
  --vb-tray: #0c0c0d;
  --vb-well: #070707;
  --vb-popout: linear-gradient(180deg, #f5f5f5 0%, #d9d9d9 100%);
  --vb-border: rgba(255,255,255,0.08);
  --vb-border-hover: rgba(255,255,255,0.13);
  --vb-shadow-raised: inset 0 1px 0 0 rgba(255,255,255,0.05), inset 0 -1px 0 0 rgba(0,0,0,0.4), 0 6px 16px -10px rgba(0,0,0,0.4), 0 1px 2px rgba(0,0,0,0.25);
  --vb-shadow-raised-hover: inset 0 1px 0 0 rgba(255,255,255,0.07), inset 0 -1px 0 0 rgba(0,0,0,0.45), 0 10px 22px -12px rgba(0,0,0,0.5), 0 1px 3px rgba(0,0,0,0.3);
  --vb-shadow-overlay: inset 0 1px 0 0 rgba(255,255,255,0.05), inset 0 -1px 0 0 rgba(0,0,0,0.4), 0 18px 40px -18px rgba(0,0,0,0.65), 0 2px 8px -4px rgba(0,0,0,0.4);
  --vb-shadow-well: inset 0 1.5px 3px rgba(0,0,0,0.85), 0 1px 0 rgba(255,255,255,0.05);
  --vb-shadow-popout: inset 0 1px 0 rgba(255,255,255,0.9), inset 0 -1px 0 rgba(0,0,0,0.18), 0 1px 2px rgba(0,0,0,0.6), 0 4px 10px -2px rgba(0,0,0,0.5);
  --vb-prismatic: linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.05) 20%, rgba(255,255,255,0.08) 50%, rgba(255,255,255,0.05) 80%, transparent 100%);
  --vb-ease: cubic-bezier(0.32, 0.72, 0, 1);
  --vb-ink: #f5f5f5;
  --vb-ink-2: #a3a3a3;
  --vb-ink-3: #737373;
  --vb-ink-4: #525252;
  --vb-ok: rgb(126 190 152);
  --vb-bad: rgb(229 115 115);
  --vb-mono: var(--font-mono, ui-monospace), ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;

  position: relative;
  z-index: 0;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 340px;
  overflow: hidden;
  border-radius: 16px;
  border: 1px solid var(--vb-border);
  background: var(--vb-raised);
  box-shadow: var(--vb-shadow-raised);
  color: var(--vb-ink);
  font-family: var(--font-inter-loaded, Inter), Inter, ui-sans-serif, system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  transition: box-shadow 150ms ease, border-color 150ms ease;
}
.vb-tile:hover {
  border-color: var(--vb-border-hover);
  box-shadow: var(--vb-shadow-raised-hover);
}
.vb-tile *, .vb-tile *::before, .vb-tile *::after { box-sizing: border-box; }
.vb-tile__edge {
  position: absolute; z-index: 3; top: 0; left: 0; right: 0; height: 1px;
  background: var(--vb-prismatic); pointer-events: none;
}
.vb-tile__spot {
  position: absolute; inset: -1px; z-index: 4; border-radius: inherit; padding: 1px; pointer-events: none;
  background: radial-gradient(240px circle at var(--vb-mx, -999px) var(--vb-my, -999px), rgba(255,255,255,0.38), transparent 70%);
  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor; mask-composite: exclude;
  opacity: 0; transition: opacity 200ms ease;
}
.vb-tile:hover .vb-tile__spot { opacity: 1; }
.vb-invert { filter: invert(1); }

/* Copy: page type, run-in, outside the picture */
.vb-copy { position: relative; z-index: 1; padding: 22px 24px 18px; }
.vb-copy__icon {
  display: inline-flex; align-items: center; justify-content: center;
  width: 34px; height: 34px; margin-bottom: 14px; border-radius: 9999px;
  background: var(--vb-well); box-shadow: var(--vb-shadow-well);
}
.vb-copy__text {
  margin: 0; max-width: 34em; font-size: 17px; line-height: 24px; letter-spacing: -0.012em;
  color: var(--vb-ink-2); text-wrap: pretty;
}
.vb-copy__text b { font-weight: 600; color: var(--vb-ink); }

/* The picture slot: a recessed tray, concentric with the tile */
.vb-pic { position: relative; flex: 1; display: flex; flex-direction: column; min-height: 0; container-type: inline-size; }
.vb-pic > * { flex: 1; }
.vb-pic--tray {
  margin: 0 8px 8px; border-radius: 9px; overflow: hidden;
  background: var(--vb-tray); box-shadow: var(--vb-shadow-well);
}
.vb-pic--bare { padding: 0 24px 24px; }

/* Shared small parts */
.vb-tnum { font-variant-numeric: tabular-nums; }
.vb-dim { color: var(--vb-ink-3); }
.vb-dot { display: inline-block; width: 6px; height: 6px; border-radius: 9999px; flex: none; }
.vb-dot--ok { background: var(--vb-ok); }
.vb-dot--bad { background: var(--vb-bad); }
.vb-bar { display: block; height: 6px; border-radius: 9999px; background: rgba(255,255,255,0.07); }
.vb-badge {
  display: inline-flex; align-items: center; gap: 6px; height: 22px; padding: 0 9px; border-radius: 6px;
  font-size: 11px; font-weight: 500; color: var(--vb-ink-2); white-space: nowrap;
  background: var(--vb-well); box-shadow: var(--vb-shadow-well);
}
.vb-kbd {
  display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 20px; padding: 0 6px;
  border-radius: 6px; font-family: var(--vb-mono); font-size: 10.5px; color: var(--vb-ink-3);
  background: var(--vb-raised); border: 1px solid var(--vb-border); box-shadow: var(--vb-shadow-raised); flex: none;
}
.vb-btn {
  display: inline-flex; align-items: center; justify-content: center; height: 28px; padding: 0 12px;
  border-radius: 8px; font-size: 12px; font-weight: 500; letter-spacing: -0.005em; white-space: nowrap;
}
.vb-btn--raised { background: var(--vb-raised); border: 1px solid var(--vb-border); border-top-color: rgba(255,255,255,0.1); box-shadow: var(--vb-shadow-raised); color: var(--vb-ink); }
.vb-btn--popout { background: var(--vb-popout); box-shadow: var(--vb-shadow-popout); color: #0a0a0a; }
.vb-caret { display: inline-block; width: 7px; height: 14px; vertical-align: -2px; background: #d4d4d4; animation: vb-blink 1s steps(1) infinite; }

/* ---------------- Deploy ---------------- */
.vb-deploy { position: relative; min-height: 300px; }
.vb-win {
  position: absolute; top: 20px; left: 20px; right: -28px; bottom: -40px;
  border-radius: 12px; overflow: hidden;
  background: var(--vb-raised); border: 1px solid var(--vb-border); box-shadow: var(--vb-shadow-overlay);
}
.vb-win::before { content: ""; position: absolute; top: 0; left: 0; right: 0; height: 1px; background: var(--vb-prismatic); }
.vb-win__bar { position: relative; display: flex; align-items: center; height: 38px; padding: 0 14px; border-bottom: 1px solid rgba(0,0,0,0.6); }
.vb-lights { display: flex; gap: 7px; }
.vb-lights i { width: 10px; height: 10px; border-radius: 9999px; background: var(--vb-well); box-shadow: var(--vb-shadow-well); }
.vb-win__title { position: absolute; left: 50%; transform: translateX(-50%); font-size: 12px; color: var(--vb-ink-3); }
.vb-term {
  position: absolute; top: 38px; left: 0; right: 0; bottom: 0;
  display: flex; flex-direction: column; gap: 7px; padding: 16px 20px;
  background: var(--vb-tray); box-shadow: inset 0 1px 0 rgba(255,255,255,0.03);
  font-family: var(--vb-mono); font-size: 13px; line-height: 20px; color: #d4d4d4; white-space: nowrap;
}
.vb-line {
  display: flex; align-items: center; gap: 8px;
  opacity: 0; transform: translateY(4px);
  transition: opacity 350ms ease, transform 500ms var(--vb-ease);
  transition-delay: calc(var(--i) * 280ms + 80ms);
}
.vb-deploy[data-on] .vb-line { opacity: 1; transform: none; }
.vb-deploy[data-on] .vb-line--late { opacity: 0; transform: translateY(4px); }
.vb-deploy[data-built] .vb-line--late { opacity: 1; transform: none; transition-delay: calc((var(--i) - 4) * 260ms + 120ms); }
.vb-mark { display: inline-flex; align-items: center; justify-content: center; width: 1ch; flex: none; color: var(--vb-ink-2); }
.vb-path { color: var(--vb-ink-3); }
.vb-sigil { color: var(--vb-ink); }
.vb-line__time { margin-left: 18px; }
.vb-spin {
  width: 9px; height: 9px; border-radius: 9999px; border: 1.5px solid rgba(255,255,255,0.15); border-top-color: #e5e5e5;
  animation: vb-spin 700ms linear infinite;
}
.vb-meter {
  position: relative; width: 168px; height: 6px; overflow: hidden; border-radius: 9999px; flex: none;
  background: var(--vb-well); box-shadow: var(--vb-shadow-well);
}
.vb-meter__fill { position: absolute; inset: 0; border-radius: inherit; transform-origin: left; background: var(--vb-popout); transition: transform 120ms linear; }
.vb-line--ready { color: var(--vb-ink); font-weight: 500; }

.vb-sat {
  position: absolute; z-index: 2; right: 20px; bottom: 20px; width: 248px; padding: 14px;
  border-radius: 14px; background: var(--vb-raised); border: 1px solid var(--vb-border); box-shadow: var(--vb-shadow-overlay);
  opacity: 0; transform: translateY(14px) scale(0.98);
  transition: opacity 260ms ease, transform 420ms var(--vb-ease);
}
.vb-sat::before { content: ""; position: absolute; top: 0; left: 12px; right: 12px; height: 1px; background: var(--vb-prismatic); }
.vb-deploy[data-built] .vb-sat { opacity: 1; transform: none; transition-delay: 900ms; }
.vb-sat__head { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 12px; color: var(--vb-ink-3); }
.vb-sat__url { margin-top: 10px; font-size: 16px; font-weight: 600; letter-spacing: -0.015em; color: var(--vb-ink); }
.vb-sat__meta { margin-top: 3px; font-family: var(--vb-mono); font-size: 11px; color: var(--vb-ink-3); }
.vb-sat__actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }

/* A phone column: the log on top, the card below it, each with room */
@container (max-width: 520px) {
  .vb-deploy { min-height: 410px; }
  .vb-win { top: 16px; left: 16px; right: -24px; }
  .vb-term { font-size: 12px; gap: 6px; padding: 14px 16px; }
  .vb-line__time, .vb-routes { display: none; }
  .vb-meter { width: 72px; }
  .vb-sat { left: 16px; right: 16px; bottom: 16px; width: auto; padding: 12px 14px; }
  .vb-sat__actions { margin-top: 10px; }
}

/* ---------------- Latency (stat) ---------------- */
.vb-stat { display: flex; flex-direction: column; min-height: 220px; }
.vb-stat__num { display: flex; align-items: baseline; gap: 4px; white-space: nowrap; font-size: 76px; line-height: 0.95; font-weight: 600; letter-spacing: -0.05em; color: var(--vb-ink); }
.vb-stat__unit { font-size: 30px; letter-spacing: -0.03em; color: var(--vb-ink-2); }
.vb-stat__label { margin-top: 10px; font-size: 13px; color: var(--vb-ink-3); }
.vb-hist { flex: 1; display: flex; flex-direction: column; padding-top: 22px; }
.vb-hist__bars {
  flex: 1; display: flex; align-items: flex-end; gap: 3px; min-height: 92px; padding: 14px 10px 0; border-radius: 10px;
  background: var(--vb-well); box-shadow: var(--vb-shadow-well);
}
.vb-hist__bar {
  flex: 1; height: var(--h); border-radius: 2px 2px 0 0; background: rgba(255,255,255,0.13);
  transform: scaleY(0); transform-origin: bottom;
  transition: transform 600ms var(--vb-ease); transition-delay: calc(var(--i) * 22ms + 150ms);
}
.vb-hist__bar[data-p50] { background: var(--vb-popout); box-shadow: 0 0 0 1px rgba(255,255,255,0.12); }
.vb-stat[data-on] .vb-hist__bar { transform: none; }
.vb-hist__axis { display: flex; justify-content: space-between; margin-top: 7px; font-family: var(--vb-mono); font-size: 10.5px; color: var(--vb-ink-4); }

/* ---------------- Command ---------------- */
.vb-cmdk { position: relative; min-height: 236px; }
.vb-pop {
  position: absolute; top: 18px; left: 18px; right: 18px; bottom: -60px; padding: 8px;
  border-radius: 16px; background: var(--vb-raised); border: 1px solid var(--vb-border); box-shadow: var(--vb-shadow-overlay);
}
.vb-pop::before { content: ""; position: absolute; top: 0; left: 14px; right: 14px; height: 1px; background: var(--vb-prismatic); }
.vb-field {
  display: flex; align-items: center; gap: 10px; height: 40px; padding: 0 8px 0 12px; border-radius: 10px;
  background: var(--vb-well); box-shadow: var(--vb-shadow-well);
}
.vb-field__glyph { color: var(--vb-ink-3); flex: none; }
.vb-field__text { flex: 1; min-width: 0; font-size: 14px; color: var(--vb-ink); white-space: nowrap; overflow: hidden; }
.vb-field__ph { color: var(--vb-ink-4); }
.vb-caret--field { width: 1.5px; height: 16px; margin-left: 1px; vertical-align: -3px; }
.vb-group { padding: 12px 10px 6px; font-size: 11px; font-weight: 500; color: var(--vb-ink-4); }
.vb-rows { position: relative; }
.vb-rows__hl {
  position: absolute; left: 0; right: 0; top: 0; height: 40px; border-radius: 8px;
  background: var(--vb-popout); box-shadow: var(--vb-shadow-popout);
  transform: translateY(calc(var(--sel) * 40px)); transition: transform 260ms var(--vb-ease);
}
.vb-row { position: relative; display: flex; align-items: center; gap: 10px; height: 40px; padding: 0 8px; border-radius: 8px; transition: color 150ms ease; }
.vb-row__icon {
  display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 7px; flex: none;
  background: var(--vb-well); box-shadow: var(--vb-shadow-well); transition: background 150ms ease, box-shadow 150ms ease;
}
.vb-row__name { font-size: 13.5px; font-weight: 500; color: var(--vb-ink); transition: color 150ms ease; }
.vb-row__meta { font-size: 12.5px; color: var(--vb-ink-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: color 150ms ease; }
.vb-row__kbd { margin-left: auto; opacity: 0; transition: opacity 150ms ease; }
.vb-row[data-selected] .vb-row__name { color: #0a0a0a; }
.vb-row[data-selected] .vb-row__meta { color: #525252; }
.vb-row[data-selected] .vb-row__icon { background: #fafafa; box-shadow: inset 0 0 0 1px rgba(0,0,0,0.08); }
.vb-row[data-selected] .vb-row__kbd { opacity: 1; background: #e5e5e5; border-color: rgba(0,0,0,0.1); box-shadow: none; color: #404040; }
.vb-row--filler .vb-row__icon { opacity: 0.6; }

/* ---------------- Edge map ---------------- */
.vb-map {
  position: relative; min-height: 236px;
  background-image: radial-gradient(rgba(255,255,255,0.075) 1px, transparent 1.2px);
  background-size: 14px 14px; background-position: 7px 7px;
}
.vb-map__lines { position: absolute; inset: 0; overflow: visible; }
.vb-arc { fill: none; stroke: rgba(255,255,255,0.1); stroke-width: 1; stroke-dasharray: 2 4; }
.vb-arc--lit {
  stroke: rgba(255,255,255,0.6); stroke-width: 1.25; stroke-dasharray: 1; stroke-dashoffset: 1;
  transition: stroke-dashoffset 900ms var(--vb-ease); transition-delay: calc(var(--i) * 140ms + 200ms);
}
.vb-map[data-on] .vb-arc--lit { stroke-dashoffset: 0; }
.vb-node {
  position: absolute; display: flex; align-items: center; gap: 7px; transform: translate(-5px, -50%);
  font-family: var(--vb-mono); font-size: 11px; color: var(--vb-ink-4); white-space: nowrap;
  transition: color 300ms ease; transition-delay: calc(var(--i) * 140ms + 900ms);
}
.vb-node[data-label] { flex-direction: column; gap: 5px; transform: translate(-50%, -5px); }
.vb-node[data-label="above"] { flex-direction: column-reverse; transform: translate(-50%, calc(-100% + 5px)); }
.vb-node__dot {
  width: 10px; height: 10px; border-radius: 9999px; flex: none;
  background: var(--vb-well); box-shadow: var(--vb-shadow-well), 0 0 0 1px rgba(255,255,255,0.06);
  transition: background 300ms ease, box-shadow 300ms ease; transition-delay: inherit;
}
.vb-map[data-on] .vb-node { color: var(--vb-ink-2); }
.vb-map[data-on] .vb-node:not(.vb-node--primary) .vb-node__dot { background: #a3a3a3; box-shadow: inset 0 1px 0 rgba(255,255,255,0.5), 0 1px 3px rgba(0,0,0,0.6); }
.vb-node--primary { color: var(--vb-ink); transform: translate(-7px, -50%); }
.vb-node--primary .vb-node__dot { width: 14px; height: 14px; background: var(--vb-popout); box-shadow: var(--vb-shadow-popout); }
.vb-node--primary .vb-node__label {
  padding: 3px 8px; border-radius: 6px; background: var(--vb-raised); border: 1px solid var(--vb-border); box-shadow: var(--vb-shadow-raised);
}
.vb-node__role { color: var(--vb-ink-3); }

/* ---------------- Autoscale dial ---------------- */
.vb-dial-wrap { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; min-height: 240px; padding: 16px; }
.vb-dial { position: relative; width: 156px; height: 156px; flex: none; }
.vb-tick {
  position: absolute; left: 50%; top: 50%; width: 2px; height: 7px; margin: -3.5px 0 0 -1px; border-radius: 1px;
  background: rgba(255,255,255,0.12);
  transform: rotate(var(--a)) translateY(-74px);
  transition: background 120ms ease;
}
.vb-tick[data-major] { height: 11px; margin-top: -5.5px; transform: rotate(var(--a)) translateY(-72px); }
.vb-tick[data-lit] { background: #e5e5e5; }
.vb-dial__min, .vb-dial__max { position: absolute; bottom: 4px; font-family: var(--vb-mono); font-size: 10.5px; color: var(--vb-ink-4); }
.vb-dial__min { left: 12px; }
.vb-dial__max { right: 8px; }
.vb-dial__socket {
  position: absolute; inset: 22px; border-radius: 9999px;
  background: var(--vb-well); box-shadow: inset 0 3px 8px rgba(0,0,0,0.75), 0 1px 0 rgba(255,255,255,0.06);
}
.vb-knob {
  position: absolute; inset: 10px; border-radius: 9999px;
  background:
    repeating-conic-gradient(from 0deg, rgba(255,255,255,0.05) 0deg 3deg, rgba(0,0,0,0.12) 3deg 6deg),
    radial-gradient(circle at 50% 28%, #2a2a2d 0%, #1b1b1d 45%, #121213 100%);
  border: 1px solid rgba(255,255,255,0.08); border-top-color: rgba(255,255,255,0.18);
  box-shadow: var(--vb-shadow-raised-hover);
}
.vb-knob::after {
  content: ""; position: absolute; inset: 11px; border-radius: 9999px;
  background: linear-gradient(180deg, #1f1f21 0%, #151516 100%);
  box-shadow: inset 0 1.5px 0 rgba(255,255,255,0.08), inset 0 -1px 0 rgba(0,0,0,0.5), 0 2px 6px rgba(0,0,0,0.5);
}
.vb-knob__notch {
  position: absolute; z-index: 1; left: 50%; top: 5px; width: 3px; height: 15px; margin-left: -1.5px; border-radius: 2px;
  background: var(--vb-popout); box-shadow: 0 0 0 1px rgba(0,0,0,0.3);
}
.vb-readout {
  display: inline-flex; align-items: center; gap: 8px; height: 34px; padding: 0 14px; border-radius: 9999px;
  background: var(--vb-well); box-shadow: var(--vb-shadow-well); white-space: nowrap;
}
.vb-readout__value { min-width: 2ch; text-align: right; font-size: 15px; font-weight: 600; color: var(--vb-ink); }
.vb-readout__unit { font-size: 12px; color: var(--vb-ink-3); }
.vb-readout__cpu { min-width: 3ch; font-family: var(--vb-mono); font-size: 12px; color: var(--vb-ink-2); }
.vb-readout__sep { width: 1px; height: 14px; background: rgba(255,255,255,0.08); }

/* ---------------- Stack keycaps ---------------- */
.vb-stack {
  position: relative; display: flex; flex-direction: column; justify-content: center; gap: 12px; min-height: 230px; overflow: hidden;
  -webkit-mask-image: linear-gradient(90deg, transparent 0, #000 64px, #000 calc(100% - 64px), transparent 100%);
  mask-image: linear-gradient(90deg, transparent 0, #000 64px, #000 calc(100% - 64px), transparent 100%);
}
.vb-keyrow {
  display: flex; gap: 12px; width: max-content; align-self: center;
  transform: translateX(var(--off)); transition: transform 1600ms var(--vb-ease);
}
.vb-stack[data-on] .vb-keyrow { transform: translateX(calc(var(--off) + var(--dir) * 34px)); }
.vb-key {
  position: relative; display: inline-flex; align-items: center; justify-content: center; width: 58px; height: 58px; flex: none;
  border-radius: 13px; background: var(--vb-raised); border: 1px solid var(--vb-border); border-top-color: rgba(255,255,255,0.1);
  box-shadow: var(--vb-shadow-raised);
}
/* Keys rise out of the tray from the centre outwards, once */
.vb-key {
  opacity: 0; transform: translateY(10px) scale(0.92);
  transition: opacity 300ms ease, transform 520ms var(--vb-ease), background 150ms ease, box-shadow 150ms ease;
  transition-delay: calc(var(--c) * 55ms);
}
.vb-stack[data-on] .vb-key { opacity: 1; transform: none; }
.vb-key__glyph { display: inline-flex; transition: transform 220ms var(--vb-ease); }
.vb-key svg { filter: grayscale(1) brightness(1.25) opacity(0.65); transition: filter 400ms ease; }
.vb-key[data-dark] svg { filter: invert(1) grayscale(1) opacity(0.65); }

/* Typed: the key sinks into its socket, the logo pops and keeps its colour for a moment */
.vb-stack[data-on] .vb-key[data-down] {
  transform: translateY(2px); transition-delay: 0ms; transition-duration: 300ms, 90ms, 90ms, 90ms;
  background: linear-gradient(180deg, #151516 0%, #1b1b1d 100%);
  box-shadow: inset 0 2px 5px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.02);
}
.vb-key[data-down] .vb-key__glyph { transform: scale(0.86); }
.vb-key[data-lit]:not([data-down]) .vb-key__glyph { animation: vb-pop 420ms var(--vb-ease); }
.vb-key[data-lit] svg { filter: none; transition-duration: 120ms; }
.vb-key[data-lit][data-dark] svg { filter: invert(1); }

/* Pointer: lift a key and show its colour */
.vb-stack[data-on] .vb-key:hover { transform: translateY(-3px); transition-delay: 0ms; box-shadow: var(--vb-shadow-raised-hover); }
.vb-key:hover svg { filter: none; transition-duration: 150ms; }
.vb-key[data-dark]:hover svg { filter: invert(1); }

.vb-key[data-popout] { background: var(--vb-popout); border-color: transparent; box-shadow: var(--vb-shadow-popout); }
.vb-key[data-popout] svg { filter: none; }
.vb-stack[data-on] .vb-key[data-popout][data-down] { background: linear-gradient(180deg, #d9d9d9 0%, #ececec 100%); box-shadow: inset 0 2px 4px rgba(0,0,0,0.25); }

/* ---------------- Rollback scrubber ---------------- */
.vb-rb { position: relative; display: flex; flex-direction: column; min-height: 220px; padding: 18px 20px 16px; }
.vb-rb__head { display: flex; align-items: center; gap: 10px; min-width: 0; }
.vb-rb__label { font-size: 13px; color: var(--vb-ink-3); white-space: nowrap; }
.vb-roll { display: inline-block; height: 20px; overflow: hidden; }
.vb-roll__track { display: flex; flex-direction: column; transition: transform 520ms var(--vb-ease); transition-delay: 500ms; }
.vb-roll__track > span { height: 20px; line-height: 20px; font-family: var(--vb-mono); font-size: 13px; color: var(--vb-ink); white-space: nowrap; }
.vb-rb[data-on] .vb-roll__track { transform: translateY(-20px); }
.vb-rb__badge { margin-left: auto; opacity: 0; transform: translateY(4px); transition: opacity 250ms ease, transform 400ms var(--vb-ease); }
.vb-rb[data-on] .vb-rb__badge { opacity: 1; transform: none; transition-delay: 1100ms; }
.vb-track {
  position: relative; flex: 1; display: flex; align-items: flex-end; gap: 3px; min-height: 112px; margin-top: 16px; padding: 26px 10px 0;
  border-radius: 10px; background: var(--vb-well); box-shadow: var(--vb-shadow-well);
}
.vb-track__bar {
  flex: 1; min-width: 2px; border-radius: 2px 2px 0 0; background: rgba(255,255,255,0.16);
  transition: background 300ms ease; transition-delay: 700ms;
}
.vb-track__bar[data-failed] { background: rgba(229,115,115,0.14); box-shadow: inset 0 0 0 1px rgba(229,115,115,0.4); }
.vb-rb[data-on] .vb-track__bar[data-after]:not([data-failed]) { background: rgba(255,255,255,0.05); }
.vb-flag {
  position: absolute; top: 6px; right: calc(10px + (100% - 20px) * (var(--n) - var(--at)) / var(--n) + 12px);
  display: inline-flex; align-items: center; gap: 5px;
  font-size: 10.5px; font-weight: 500; color: var(--vb-bad); white-space: nowrap;
}
.vb-handle {
  position: absolute; top: 4px; bottom: -6px; width: 4px; margin-left: -2px; border-radius: 9999px;
  left: calc(10px + (100% - 20px) * (var(--at) + 1) / var(--n) - 1.5px);
  background: var(--vb-popout); box-shadow: var(--vb-shadow-popout);
  transition: left 1100ms var(--vb-ease); transition-delay: 250ms;
}
.vb-handle::before {
  content: ""; position: absolute; left: 50%; top: -2px; width: 12px; height: 12px; margin-left: -6px; border-radius: 9999px;
  background: var(--vb-popout); box-shadow: var(--vb-shadow-popout);
}
.vb-axis { display: flex; justify-content: space-between; margin-top: 8px; padding: 0 10px; font-family: var(--vb-mono); font-size: 10.5px; color: var(--vb-ink-4); }

@container (max-width: 380px) {
  .vb-rb__badge { display: none; }
}

@keyframes vb-blink { 50% { opacity: 0; } }
@keyframes vb-pop { 0% { transform: scale(0.86); } 55% { transform: scale(1.12); } 100% { transform: scale(1); } }
@keyframes vb-spin { to { transform: rotate(360deg); } }

@media (prefers-reduced-motion: reduce) {
  .vb-tile, .vb-tile * { transition-duration: 1ms !important; transition-delay: 0ms !important; animation: none !important; }
}
`;
