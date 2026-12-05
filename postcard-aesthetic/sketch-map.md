# SketchMap — a hand-drawn world map with pins, cities, countries and routes

A world map drawn in pencil on cream paper:
- Coastlines wobble like a pencil drew them, the sea has little wave marks, and a faint dashed graticule sits underneath.
- Any country can be coloured in a pastel with pencil hatching laid over it.
- Any city or place can get a marker: a map pin, a pulsing "you are here" dot, a heart or a star. Each has a handwritten label with a paper halo, so it stays readable over coastlines.
- Places can be joined by dashed routes that arc gently and draw themselves in, and a paper plane can fly along a route on a loop.
- Hovering over a marker (or focusing it with the keyboard) shows a paper tag with its note.

It can show the whole world, zoom to a set of countries (`focus={["India"]}`), or zoom to any lon/lat box. Coordinates are real (longitude, latitude), so dropping a city in is just looking it up.

It grew out of the "Where I've worked" map in the original portfolio (Gwalior → Accra, Delhi, Mysuru), generalised to any place on Earth.

Part of the **Postcard aesthetic** section. See [README](./README.md) for the shared palette.

> **For the implementing Claude:** reproduce this exactly. Country shapes come from `world-atlas` (Natural Earth, public domain) through `topojson-client`, and are projected with `d3-geo`. Every projected number is **rounded to one decimal** (`path.digits(1)` and `r1()`). Without that, the server and the browser disagree in the 15th decimal place and React reports a hydration mismatch. Keep the rounding.

## Requirements

- React 18+, **Tailwind CSS v4**, `framer-motion` 11+.
- `npm i d3-geo topojson-client world-atlas` and `npm i -D @types/d3-geo @types/topojson-client @types/topojson-specification @types/geojson`
- `resolveJsonModule: true` in `tsconfig.json` (the Next.js default) to import the map data.
- A handwriting font for labels. It reads `--font-pc-hand` and falls back to `"Caveat", cursive`.
- Client component (`"use client"`). It still server-renders: the map is in the HTML before JS loads.

## 1. (Optional) palette tokens

```css
@theme static {
  --color-pc-ink: #2e2a33;    /* coastlines, labels */
  --color-pc-rose: #c2456b;   /* default marker + route colour */
  --color-pc-paper: #fbf6ec;  /* the sea */
  --color-pc-note: #fffdf6;   /* the hover tag */
  --font-pc-hand: "Caveat", cursive;
}
```

## 2. Add the component

`SketchMap.tsx`:

```tsx
"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";
import { geoEqualEarth, geoGraticule10, geoMercator, geoNaturalEarth1, geoPath, type GeoProjection } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import world from "world-atlas/countries-110m.json";

/* ───────────── palette (falls back when the tokens aren't set) ───────────── */

const INK = "var(--color-pc-ink, #2e2a33)";
const ROSE = "var(--color-pc-rose, #c2456b)";
const PAPER = "var(--color-pc-paper, #fbf6ec)";
const NOTE = "var(--color-pc-note, #fffdf6)";
const HAND = "var(--font-pc-hand, 'Caveat', cursive)";
const LAND = "#e9efe4";

/* ───────────── types ───────────── */

export type MapPlace = {
  id: string;
  label: string;
  lon: number;
  lat: number;
  /** pin = map pin, dot = pulsing dot ("you are here"), heart, star. */
  kind?: "pin" | "dot" | "heart" | "star";
  color?: string;
  /** Shown in the paper tag when the place is hovered, focused or active. */
  note?: string;
  /** Which side of the marker the label sits on. */
  labelSide?: "left" | "right" | "top" | "bottom";
};

export type MapRoute = {
  from: string;
  to: string;
  /** How much the line arcs: 0 is straight, 0.3 is a gentle curve. Negative bends the other way. */
  bend?: number;
  /** Fly a little paper plane along it. */
  plane?: boolean;
  color?: string;
};

export type SketchMapProps = {
  places?: MapPlace[];
  routes?: MapRoute[];
  /** Country name (as in Natural Earth, e.g. "India", "United States of America") → fill colour. */
  countries?: Record<string, string>;
  /** Fit the view to these countries, or to a [[west, south], [east, north]] box. Whole world by default. */
  focus?: string[] | [[number, number], [number, number]];
  projection?: "equalEarth" | "naturalEarth" | "mercator";
  /** Drawing size. The SVG scales to its container's width. */
  width?: number;
  height?: number;
  graticule?: boolean;
  /** Write country names on highlighted countries. */
  countryLabels?: boolean;
  hideAntarctica?: boolean;
  activeId?: string | null;
  onPlaceClick?: (place: MapPlace) => void;
  ariaLabel?: string;
  className?: string;
};

type CountryFeature = Feature<Geometry, { name: string }>;

// Round projected numbers so the server and the browser produce identical markup
// (their floating point can differ in the 15th decimal and break hydration).
const r1 = (n: number) => Math.round(n * 10) / 10;

const ALL = (() => {
  const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  return (feature(topo, topo.objects.countries) as FeatureCollection<Geometry, { name: string }>).features as CountryFeature[];
})();

const PROJECTIONS: Record<NonNullable<SketchMapProps["projection"]>, () => GeoProjection> = {
  equalEarth: geoEqualEarth,
  naturalEarth: geoNaturalEarth1,
  mercator: geoMercator,
};

/* ───────────── markers ───────────── */

function Marker({ kind = "pin", color }: { kind?: MapPlace["kind"]; color: string }) {
  const s = { stroke: INK, strokeWidth: 1.4, strokeLinejoin: "round" as const };
  if (kind === "dot")
    return (
      <>
        <motion.circle r={6} fill={color} opacity={0.35} animate={{ r: [6, 15], opacity: [0.45, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }} />
        <circle r={5.5} fill={color} {...s} />
      </>
    );
  if (kind === "heart") return <path d="M0 6 C-9 -1 -7 -9 -2.5 -8 C-1 -7.6 -0.3 -6.6 0 -5.6 C0.3 -6.6 1 -7.6 2.5 -8 C7 -9 9 -1 0 6 Z" fill={color} {...s} />;
  if (kind === "star") return <path d="M0 -9 L2.6 -2.8 L9 -2.6 L4 1.6 L5.6 8 L0 4.4 L-5.6 8 L-4 1.6 L-9 -2.6 L-2.6 -2.8 Z" fill={color} {...s} />;
  // pin: the tip sits exactly on the place
  return (
    <>
      <ellipse cx={0} cy={0} rx={4} ry={1.6} fill="#000" opacity={0.18} />
      <path d="M0 0 C-2 -6 -8 -10 -8 -16 A8 8 0 1 1 8 -16 C8 -10 2 -6 0 0 Z" fill={color} {...s} />
      <circle cy={-16} r={3} fill={NOTE} stroke={INK} strokeWidth={1.1} />
    </>
  );
}

/* ───────────── a route with an optional paper plane ───────────── */

function Route({ d, color, plane, inView, reduced, i }: { d: string; color: string; plane?: boolean; inView: boolean; reduced: boolean; i: number }) {
  const pathRef = useRef<SVGPathElement>(null);
  const planeRef = useRef<SVGGElement>(null);

  useEffect(() => {
    if (!plane || !inView || reduced) return;
    const controls = animate(0, 1, {
      duration: 5,
      ease: "easeInOut",
      repeat: Infinity,
      repeatDelay: 1.6,
      delay: 0.8 + i * 0.4,
      onUpdate: (v) => {
        const path = pathRef.current;
        const g = planeRef.current;
        if (!path || !g) return;
        const L = path.getTotalLength();
        const a = path.getPointAtLength(v * L);
        const b = path.getPointAtLength(Math.min(v * L + 1, L));
        const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
        g.setAttribute("transform", `translate(${a.x} ${a.y}) rotate(${angle})`);
        g.setAttribute("opacity", v < 0.03 || v > 0.97 ? "0" : "1");
      },
    });
    return () => controls.stop();
  }, [plane, inView, reduced, i]);

  return (
    <g>
      <path ref={pathRef} d={d} fill="none" stroke={INK} strokeOpacity={0.15} strokeWidth={1.4} strokeDasharray="2 5" strokeLinecap="round" />
      <motion.path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeDasharray="5 6"
        strokeLinecap="round"
        initial={reduced ? false : { pathLength: 0 }}
        animate={inView ? { pathLength: 1 } : undefined}
        transition={{ duration: 1.4, ease: "easeInOut", delay: 0.3 + i * 0.25 }}
      />
      {plane && !reduced && (
        <g ref={planeRef} opacity={0} aria-hidden>
          <path d="M-10 -6.5 L11 0 L-10 6.5 L-5 0 Z" fill={NOTE} stroke={color} strokeWidth={1.4} strokeLinejoin="round" />
          <path d="M-5 0 L11 0" stroke={color} strokeWidth={1} />
        </g>
      )}
    </g>
  );
}

/* ───────────── the map ───────────── */

export default function SketchMap({
  places = [],
  routes = [],
  countries = {},
  focus,
  projection = "equalEarth",
  width = 960,
  height = 520,
  graticule = true,
  countryLabels = false,
  hideAntarctica = true,
  activeId,
  onPlaceClick,
  ariaLabel = "Map",
  className,
}: SketchMapProps) {
  const uid = useId().replace(/:/g, "");
  const wrap = useRef<HTMLDivElement>(null);
  const inView = useInView(wrap, { once: true, amount: 0.3 });
  const reduced = !!useReducedMotion();
  const [hover, setHover] = useState<string | null>(null);

  const { proj, path, shapes, sphere, grid } = useMemo(() => {
    const proj = PROJECTIONS[projection]();
    const pad = 16;
    const extent: [[number, number], [number, number]] = [
      [pad, pad],
      [width - pad, height - pad],
    ];
    const features = ALL.filter((f) => !(hideAntarctica && f.properties.name === "Antarctica"));
    if (Array.isArray(focus) && typeof focus[0] === "string") {
      const picked = features.filter((f) => (focus as string[]).includes(f.properties.name));
      proj.fitExtent(extent, { type: "FeatureCollection", features: picked.length ? picked : features });
    } else if (Array.isArray(focus)) {
      const [[w, s], [e, n]] = focus as [[number, number], [number, number]];
      proj.fitExtent(extent, { type: "MultiPoint", coordinates: [[w, s], [e, s], [e, n], [w, n]] });
    } else {
      proj.fitExtent(extent, hideAntarctica ? { type: "FeatureCollection", features } : { type: "Sphere" });
    }
    const path = geoPath(proj).digits(1);
    return {
      proj,
      path,
      shapes: features.map((f) => {
        const [cx, cy] = path.centroid(f);
        return { name: f.properties.name, d: path(f) ?? "", c: [r1(cx), r1(cy)] as const };
      }),
      // the globe outline only makes sense when the whole sphere is in view
      sphere: focus || hideAntarctica ? null : path({ type: "Sphere" }),
      grid: path(geoGraticule10()) ?? "",
    };
  }, [projection, width, height, focus, hideAntarctica]);

  const pts = useMemo(
    () =>
      Object.fromEntries(
        places.map((p) => {
          const xy = proj([p.lon, p.lat]);
          return [p.id, xy ? { x: r1(xy[0]), y: r1(xy[1]) } : null];
        }),
      ),
    [places, proj],
  );

  const routeD = (r: MapRoute) => {
    const a = pts[r.from];
    const b = pts[r.to];
    if (!a || !b) return null;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const bend = r.bend ?? 0.25;
    // control point pushed sideways from the midpoint; flip so positive bends arc upward
    const sign = dx >= 0 ? -1 : 1;
    return `M${a.x} ${a.y} Q${r1(mx + sign * dy * bend)} ${r1(my - sign * dx * bend)} ${b.x} ${b.y}`;
  };

  const shown = places.find((p) => p.id === (hover ?? activeId));
  const shownPt = shown ? pts[shown.id] : null;

  const onKey = (e: KeyboardEvent, p: MapPlace) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onPlaceClick?.(p);
    }
  };

  return (
    <div ref={wrap} className={`relative ${className ?? ""}`}>
      <svg viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full" role="img" aria-label={ariaLabel}>
        <defs>
          {/* pencil wobble for the coastlines */}
          <filter id={`wobble-${uid}`} x="-2%" y="-2%" width="104%" height="104%">
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="3" />
            <feDisplacementMap in="SourceGraphic" scale="1.8" />
          </filter>
          {/* little wave marks for the sea */}
          <pattern id={`sea-${uid}`} width="18" height="18" patternUnits="userSpaceOnUse">
            <path d="M1 12 q4 -3 8 0 t8 0" fill="none" stroke="#2e2a33" strokeOpacity="0.09" strokeWidth="1" />
          </pattern>
          {sphere && (
            <clipPath id={`globe-${uid}`}>
              <path d={sphere} />
            </clipPath>
          )}
          {/* pencil hatching laid over highlighted countries */}
          <pattern id={`hatch-${uid}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="#2e2a33" strokeOpacity="0.16" strokeWidth="1.2" />
          </pattern>
        </defs>

        {/* sea */}
        {sphere ? (
          <path d={sphere} fill={PAPER} stroke={INK} strokeOpacity={0.5} strokeWidth={1.3} />
        ) : (
          <rect width={width} height={height} fill={PAPER} />
        )}
        <g clipPath={sphere ? `url(#globe-${uid})` : undefined}>
          <rect width={width} height={height} fill={`url(#sea-${uid})`} />
          {graticule && <path d={grid} fill="none" stroke={INK} strokeOpacity={0.08} strokeWidth={0.8} strokeDasharray="2 4" />}
        </g>

        {/* land, drawn in pencil */}
        <g style={{ filter: `url(#wobble-${uid})` }} strokeLinejoin="round">
          {shapes.map((s) => {
            const fill = countries[s.name];
            return (
              <g key={s.name}>
                <path d={s.d} fill={fill ?? LAND} stroke={INK} strokeOpacity={fill ? 0.85 : 0.38} strokeWidth={fill ? 1.2 : 0.6}>
                  <title>{s.name}</title>
                </path>
                {fill && <path d={s.d} fill={`url(#hatch-${uid})`} pointerEvents="none" />}
              </g>
            );
          })}
        </g>

        {countryLabels &&
          shapes
            .filter((s) => countries[s.name] && Number.isFinite(s.c[0]))
            .map((s) => (
              <text key={s.name} x={s.c[0]} y={s.c[1]} textAnchor="middle" fill={INK} opacity={0.5} style={{ fontFamily: HAND, fontSize: 22 }}>
                {s.name}
              </text>
            ))}

        {/* routes */}
        {routes.map((r, i) => {
          const d = routeD(r);
          return d ? <Route key={`${r.from}-${r.to}`} d={d} color={r.color ?? ROSE} plane={r.plane} inView={inView} reduced={reduced} i={i} /> : null;
        })}

        {/* places */}
        {places.map((p, i) => {
          const pt = pts[p.id];
          if (!pt) return null;
          const side = p.labelSide ?? "right";
          const lx = side === "left" ? -12 : side === "right" ? 12 : 0;
          const ly = side === "top" ? -26 : side === "bottom" ? 22 : -6;
          const anchor = side === "left" ? "end" : side === "right" ? "start" : "middle";
          const lit = hover === p.id || activeId === p.id;
          return (
            <g
              key={p.id}
              transform={`translate(${pt.x} ${pt.y})`}
              role="button"
              tabIndex={0}
              aria-label={p.note ? `${p.label}: ${p.note}` : p.label}
              onMouseEnter={() => setHover(p.id)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(p.id)}
              onBlur={() => setHover(null)}
              onClick={() => onPlaceClick?.(p)}
              onKeyDown={(e) => onKey(e, p)}
              className="cursor-pointer outline-none"
            >
              <motion.g
                initial={reduced ? false : { y: -24, opacity: 0 }}
                animate={inView ? { y: 0, opacity: 1, scale: lit ? 1.25 : 1 } : undefined}
                transition={{ type: "spring", stiffness: 420, damping: 16, delay: inView && !lit ? 0.15 + i * 0.08 : 0 }}
              >
                <Marker kind={p.kind} color={p.color ?? ROSE} />
              </motion.g>
              <text
                x={lx}
                y={ly}
                textAnchor={anchor}
                fill={lit ? ROSE : INK}
                stroke={PAPER}
                strokeWidth={4}
                paintOrder="stroke"
                strokeLinejoin="round"
                style={{ fontFamily: HAND, fontSize: 22 }}
              >
                {p.label}
              </text>
            </g>
          );
        })}
      </svg>

      {/* paper tag for the hovered / active place */}
      {shown?.note && shownPt && (
        <motion.div
          key={shown.id}
          initial={{ opacity: 0, y: 6, rotate: 0 }}
          animate={{ opacity: 1, y: 0, rotate: -2 }}
          transition={{ type: "spring", stiffness: 380, damping: 26 }}
          className="pointer-events-none absolute z-10 max-w-[220px] -translate-x-1/2 rounded-[6px] px-3 py-1.5 text-[18px] leading-6 shadow-[0_8px_18px_-10px_rgba(60,40,20,0.5)]"
          style={{
            left: `${(shownPt.x / width) * 100}%`,
            top: `calc(${(shownPt.y / height) * 100}% + 14px)`,
            background: NOTE,
            color: INK,
            border: `1.5px solid ${INK}`,
            fontFamily: HAND,
          }}
        >
          {shown.note}
        </motion.div>
      )}
    </div>
  );
}
```

## 3. Use it

```tsx
import SketchMap, { type MapPlace } from "@/components/SketchMap";

const places: MapPlace[] = [
  { id: "gwl", label: "Gwalior", lon: 78.18, lat: 26.22, kind: "heart", note: "home ♥" },
  { id: "del", label: "New Delhi", lon: 77.21, lat: 28.61, color: "#d8cbf0", note: "Curnish Technology · 2025", labelSide: "left" },
  { id: "mys", label: "Mysuru", lon: 76.64, lat: 12.3, kind: "dot", color: "#f6e29b", note: "Infosys · now", labelSide: "left" },
  { id: "acc", label: "Accra", lon: -0.19, lat: 5.6, color: "#f5bfca", note: "Indians in Ghana · remote" },
  { id: "tok", label: "Tokyo", lon: 139.69, lat: 35.68, kind: "star", color: "#c4dfc9", note: "someday ✿" },
];

export default function WhereIveBeen() {
  const [active, setActive] = useState<string | null>(null);
  return (
    <SketchMap
      places={places}
      routes={[
        { from: "gwl", to: "acc", plane: true, bend: 0.3 },
        { from: "gwl", to: "mys", bend: -0.2 },
        { from: "gwl", to: "tok", color: "#4f8a5e" },
      ]}
      countries={{ India: "#fbe8d6", Ghana: "#f5bfca", Japan: "#c4dfc9" }}
      activeId={active}
      onPlaceClick={(p) => setActive(p.id)}
      ariaLabel="Map of places I've lived and worked: Gwalior, New Delhi, Mysuru, Accra"
    />
  );
}
```

Zoom to one country, with its name written on it:

```tsx
<SketchMap
  focus={["India"]}
  projection="mercator"
  width={600}
  height={640}
  countries={{ India: "#fbe8d6" }}
  countryLabels
  places={places.slice(0, 3)}
/>
```

Zoom to a region by box (`[[west, south], [east, north]]` in degrees):

```tsx
<SketchMap focus={[[-20, -36], [80, 38]]} /> {/* Africa to India */}
```

### Props

| Prop | Default | What it does |
| --- | --- | --- |
| `places` | `[]` | Markers. `{ id, label, lon, lat, kind?, color?, note?, labelSide? }`. |
| `routes` | `[]` | Dashed arcs between two place ids. `{ from, to, bend?, plane?, color? }`. |
| `countries` | `{}` | Country name → fill colour. Highlighted countries also get pencil hatching and a darker outline. |
| `focus` | whole world | Country names to fit, or a `[[w, s], [e, n]]` box. |
| `projection` | `"equalEarth"` | `"equalEarth"` (honest areas), `"naturalEarth"` (rounder, friendlier), `"mercator"` (best when zoomed in). |
| `width` / `height` | `960` / `520` | Drawing size. The SVG scales to its container's width; this sets the shape. |
| `graticule` | `true` | Faint dashed lines of latitude and longitude. |
| `countryLabels` | `false` | Handwritten names on highlighted countries. |
| `hideAntarctica` | `true` | Leaves it out so the world fits the frame better. Set `false` to draw the full globe outline instead. |
| `activeId` | — | Keeps a place's tag open (e.g. the one picked in a list next to the map). |
| `onPlaceClick` | — | Called when a marker is clicked or activated with Enter / Space. |
| `ariaLabel` | `"Map"` | Describe what the map shows. Screen readers get this, plus each marker as a button. |

Country names are Natural Earth's short names: `"United States of America"`, `"United Kingdom"`, `"Dem. Rep. Congo"`, `"S. Korea"`. Hover over a country to see its exact name in the tooltip.

## How it works (base knowledge)

- **Data:** `world-atlas/countries-110m.json` is a TopoJSON file of every country at 1:110m scale (about 100 KB). `topojson-client`'s `feature()` turns it into GeoJSON once, at module load.
- **Projection:** `d3-geo` turns lon/lat into x/y. `fitExtent` scales and centres the projection, so the chosen countries (or box, or whole world) fill the frame with a 16px margin. The same projection places the markers, so they always line up with the coastlines.
- **The pencil look:** an `feTurbulence` + `feDisplacementMap` filter nudges every coastline by about 2px. It's applied to the land group only, so labels and markers stay crisp. Highlighted countries get a second copy of their shape filled with a diagonal-line pattern (the hatching).
- **Routes:** a quadratic curve whose control point is pushed sideways from the midpoint by `bend × distance`. It always arcs "up" for positive bends, whichever way the route runs. A faint dotted copy sits under an animated dashed copy that draws itself in (`pathLength` 0 → 1) when the map scrolls into view.
- **The plane:** `framer-motion`'s `animate()` runs 0 → 1 on a loop. Each frame the plane is placed with `getPointAtLength` and turned to face along the path. It fades out at both ends, so it never sits on top of a marker.
- **Markers** drop in one after another (a spring from `y: -24`) once the map is 30% in view. Pins are drawn so their tip sits exactly on the coordinate.
- **Why round:** Node and the browser can produce different last digits for the same trigonometry, and the SVG path strings must match character for character for hydration. One decimal is far below a pixel.

## Tips

- For more detail when zoomed into a small country, swap in `world-atlas/countries-50m.json` (about 750 KB). Only do that if you need it.
- Labels can collide when two places are close (Gwalior and New Delhi). Use `labelSide` to push one left and the other right.
- Use `kind: "dot"` for exactly one place (where you are now). Its pulse is the eye-catcher, and two of them compete.
- Put a list of the places next to the map and pass `activeId` from it, so hovering the list opens the matching tag on the map.
