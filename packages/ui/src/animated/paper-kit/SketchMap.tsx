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

function Route({
  d,
  color,
  plane,
  inView,
  reduced,
  i,
  maskId,
  width,
  height,
}: {
  d: string;
  color: string;
  plane?: boolean;
  inView: boolean;
  reduced: boolean;
  i: number;
  maskId: string;
  width: number;
  height: number;
}) {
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
      {/* The dashed line draws itself in through a mask. framer-motion's pathLength would
          overwrite the 5 6 dash pattern (and in 11.x can write "[object Object]px" after a
          remount), so a solid stroke in the mask is what animates, via the native pathLength. */}
      <mask id={maskId} maskUnits="userSpaceOnUse" x={0} y={0} width={width} height={height}>
        <path
          d={d}
          fill="none"
          stroke="#fff"
          strokeWidth={6}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1 1"
          style={{
            strokeDashoffset: reduced || inView ? 0 : 1,
            transition: reduced ? undefined : `stroke-dashoffset 1.4s ease-in-out ${0.3 + i * 0.25}s`,
          }}
        />
      </mask>
      <path d={d} fill="none" stroke={color} strokeWidth={1.8} strokeDasharray="5 6" strokeLinecap="round" mask={`url(#${maskId})`} />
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

export function SketchMap({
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

  const { proj, shapes, sphere, grid } = useMemo(() => {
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
          return d ? <Route
              key={`${r.from}-${r.to}`}
              d={d}
              color={r.color ?? ROSE}
              plane={r.plane}
              inView={inView}
              reduced={reduced}
              i={i}
              maskId={`route-${uid}-${i}`}
              width={width}
              height={height}
            /> : null;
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

export default SketchMap;
