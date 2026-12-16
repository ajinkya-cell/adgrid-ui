"use client";

import { forwardRef, useEffect, useId, useRef, type PointerEvent } from "react";
import { ChartCard, ChartTray, type ChartCardProps } from "./ChartCard";
import { ChartTooltip, SubtleNumber } from "./ChartTooltip";
import { XLabels, YGrid, labelWidth } from "./axes";
import { useActiveIndex, useTween, useWidth } from "./hooks";
import { MOVE } from "./motion";
import { areaPath, compact, linear, linePath, niceDomain, num, smoothPath, type Pt } from "./scale";
import { useChartPalette } from "./theme";
import { BREATHE_CSS, TrayState, useSeriesState, useSvgFills, type SeriesStateProps } from "./style";

// Lines over time, lit from above. The first series is the popout line, the lightest thing in the
// plot; the others step down in luminance and dash. The area variant hangs a soft white wash under
// each line (lighting, not decoration). A crosshair with pearls follows the pointer or the arrow
// keys. On mount the lines rise from the baseline; on new data they glide.

export type Datum = Record<string, string | number | null | undefined>;

export interface ChartSeries {
  /** The field in each datum that holds this series' value. */
  key: string;
  label: string;
  /** Luminance step, 0 (popout) to 3. Defaults to the series' index, so colour follows the entity. */
  tone?: number;
}

export interface LineChartProps extends Omit<ChartCardProps, "legend" | "table" | "children">, SeriesStateProps {
  data: Datum[];
  series: ChartSeries[];
  /** The field holding each point's category or time label. */
  xKey: string;
  variant?: "line" | "area";
  curve?: "linear" | "smooth";
  /** Plot height in px. Default 180. */
  height?: number;
  grid?: boolean;
  legend?: boolean;
  tooltip?: boolean;
  /** A pearl on the last point of the first series. Default true. */
  endMarker?: boolean;
  yMin?: number;
  yMax?: number;
  formatValue?: (value: number) => string;
  formatX?: (x: string | number) => string;
  animateOnMount?: boolean;
  /** While the crosshair shows, the card's headline shows the hovered value of the first series. */
  followValue?: boolean;
  /** A value pill pinned to the right edge at the first series' latest point. */
  badge?: boolean;
  /** A ring that breathes around the latest point, for live data. */
  pulse?: boolean;
  /** While the crosshair shows, the lines to its right fade back. */
  scrubDim?: boolean;
  /** Dashed horizontal lines, e.g. a target or an average. */
  referenceLines?: { value: number; label?: string }[];
  /** Marks on the x-axis, e.g. a release or an incident; `x` matches a value of `xKey`. */
  annotations?: { x: string | number; label: string }[];
  /** Fit the y-axis tightly to the data, so small moves fill the height. */
  exaggerate?: boolean;
  /** How the lines appear: rise from the baseline (default), draw left to right, or none. */
  enter?: "rise" | "draw" | "none";
}

const PAD = { r: 14, t: 16, b: 28 };
const BADGE_W = 58;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

const LINE_CSS = `
.v-line-pulse{transform-box:fill-box;transform-origin:center;animation:v-line-pulse 1.8s ease-out infinite}
@keyframes v-line-pulse{0%{transform:scale(1);opacity:.55}100%{transform:scale(3.2);opacity:0}}
.v-line-draw{transform-box:fill-box;transform-origin:left;animation:v-line-draw 1.1s cubic-bezier(0.22,1,0.36,1) both}
@keyframes v-line-draw{from{transform:scaleX(0)}}
@media (prefers-reduced-motion:reduce){.v-line-pulse{animation:none;opacity:0}.v-line-draw{animation:none}}
`;

export const LineChart = forwardRef<HTMLDivElement, LineChartProps>(function LineChart(
  {
    data,
    series,
    xKey,
    variant = "line",
    curve = "smooth",
    height = 180,
    grid = true,
    legend = true,
    tooltip = true,
    endMarker = true,
    yMin,
    yMax,
    formatValue = compact,
    formatX = String,
    animateOnMount = true,
    followValue = false,
    badge = false,
    pulse = false,
    scrubDim = false,
    referenceLines,
    annotations,
    exaggerate = false,
    enter: enterProp,
    interactiveLegend,
    hiddenSeries,
    pinnedSeries,
    onSeriesToggle,
    onSeriesPin,
    ...card
  },
  ref
) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const pal = useChartPalette(card.palette);
  const [plotRef, width] = useWidth<HTMLDivElement>();
  const n = data.length;
  const loading = !!card.loading;
  const look = { pattern: card.pattern ?? "none", fillStyle: card.fillStyle ?? "flat" } as const;
  const fills = useSvgFills(uid, look);
  const ss = useSeriesState(series.map((s) => s.key), { interactiveLegend, hiddenSeries, pinnedSeries, onSeriesToggle, onSeriesPin });
  const real = series.flatMap((s) => data.map((d) => num(d[s.key])));
  // The domain comes from the visible series only, so hiding one rescales the axis.
  const visibleReal = series.flatMap((s, si) => (ss.isHidden(s.key) ? [] : real.slice(si * n, si * n + n)));
  const domainVals = visibleReal.length ? visibleReal : real;
  const { active, setActive, focusProps } = useActiveIndex(n);
  // The crosshair stays mounted at the last point so it can fade out, and glides between points
  // only while it is already showing (it snaps into place on the first hover).
  const last = useRef<number | null>(null);
  const glide = active != null && last.current != null;
  const at = active ?? last.current;
  useEffect(() => {
    last.current = active;
  });

  const refs = referenceLines ?? [];
  // Reference lines count toward the domain, so they always sit inside the plot.
  const dataMin = domainVals.length ? Math.min(...domainVals, ...refs.map((r) => r.value)) : 0;
  const dataMax = domainVals.length ? Math.max(...domainVals, ...refs.map((r) => r.value)) : 1;
  const tickCount = height < 140 ? 3 : 4;
  let min: number, max: number, ticks: number[];
  if (exaggerate && yMin == null && yMax == null) {
    // Tight: a little air around the data, ticks only where they fall inside it.
    const span = dataMax - dataMin || Math.abs(dataMax) || 1;
    min = dataMin - span * 0.08;
    max = dataMax + span * 0.08;
    ticks = niceDomain(min, max, tickCount).ticks.filter((t) => t >= min && t <= max);
  } else {
    const floor = yMin ?? (variant === "area" || (dataMin >= 0 && dataMin <= dataMax * 0.4) ? Math.min(0, dataMin) : dataMin);
    ({ min, max, ticks } = niceDomain(floor, yMax ?? dataMax, tickCount));
  }
  const enter = enterProp ?? (animateOnMount ? "rise" : "none");
  // While loading, every line lies flat mid-way and breathes; when data lands it morphs into shape.
  const raw = loading ? real.map(() => (min + max) / 2) : real;
  // New points start from the series' previous last value, so appended data slides in instead of
  // rising from zero.
  const prevN = useRef(n);
  const shown = useTween(raw, enter === "rise", 0.8, (from) => {
    const p = prevN.current;
    if (!p) return from;
    return series.flatMap((_, si) => Array.from({ length: n }, (_, k) => from[si * p + Math.min(k, p - 1)] ?? 0));
  });
  useEffect(() => {
    prevN.current = n;
  });
  // The axis glides to a new range instead of jumping.
  const [dMin, dMax] = useTween([min, max], false, 0.5);

  const padL = labelWidth(ticks.map(formatValue));
  const padR = badge ? BADGE_W : PAD.r;
  const iw = Math.max(1, width - padL - padR);
  const xAt = (i: number) => padL + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
  const yAt = linear(dMin, dMax, height - PAD.b, PAD.t);
  const smooth = curve === "smooth";
  const points = (si: number): Pt[] => data.map((_, i) => [xAt(i), yAt(shown[si * n + i])]);

  const onPointer = (e: PointerEvent<SVGRectElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - rect.left) / rect.width) * (n - 1));
    setActive(Math.min(Math.max(i, 0), n - 1));
  };

  const toneOf = (si: number) => series[si].tone ?? si;
  const labelId = `${uid}-label`;
  const visible = series.map((s, si) => ({ s, si })).filter(({ s }) => !ss.isHidden(s.key));
  const lead = visible[0]?.si ?? 0;
  const followed = followValue && active != null && !loading && n > 0;
  const lastY = n > 0 ? yAt(shown[lead * n + n - 1]) : 0;
  const lastValue = n > 0 ? num(data[n - 1][series[lead].key]) : 0;
  const scrubX = scrubDim && active != null ? xAt(active) : null;
  const annotated = (annotations ?? [])
    .map((a) => ({ ...a, i: data.findIndex((d) => d[xKey] === a.x) }))
    .filter((a) => a.i >= 0);

  return (
    <ChartCard
      {...card}
      ref={ref}
      labelId={labelId}
      value={followed ? <SubtleNumber value={formatValue(num(data[active!][series[lead].key]))} /> : card.value}
      valueCaption={followed ? formatX(data[active!][xKey] ?? "") : card.valueCaption}
      legend={
        legend && series.length > 1
          ? series.map((s, si) => ({
              label: s.label,
              tone: toneOf(si),
              ...(ss.interactive
                ? { hidden: ss.isHidden(s.key), pinned: ss.pinned === s.key, onToggle: () => ss.toggle(s.key), onPin: () => ss.pin(s.key) }
                : null),
            }))
          : undefined
      }
      table={{
        columns: [xKey, ...series.map((s) => (ss.isHidden(s.key) ? `${s.label} (hidden)` : s.label))],
        rows: data.map((d) => [formatX(d[xKey] ?? ""), ...series.map((s) => formatValue(num(d[s.key])))]),
      }}
    >
      <ChartTray ref={plotRef} style={{ height }} role="img" aria-labelledby={card.label ? labelId : undefined} {...focusProps}>
        {n === 0 && <TrayState loading={loading} text={card.emptyText} />}
        {width > 0 && n > 0 && (
          <svg width={width} height={height} className="absolute inset-0 block overflow-visible">
            {loading && <style>{BREATHE_CSS}</style>}
            {(pulse || enter === "draw") && <style>{LINE_CSS}</style>}
            <defs>
              {/* Scrub dimming: everything right of the crosshair is drawn at 35%. */}
              <mask id={`${uid}-scrub`} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}>
                <rect x="0" y="0" width={scrubX ?? width} height={height} fill="#fff" />
                {scrubX != null && <rect x={scrubX} y="0" width={Math.max(0, width - scrubX)} height={height} fill="rgb(89,89,89)" />}
              </mask>
              {enter === "draw" && (
                <clipPath id={`${uid}-draw`}>
                  <rect className="v-line-draw" x={padL - 4} y="0" width={iw + 8} height={height} />
                </clipPath>
              )}
              {series.map((s, si) => (
                <linearGradient key={s.key} id={`${uid}-a${si}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={pal.tone(toneOf(si)).areaColor} stopOpacity={pal.tone(toneOf(si)).area} />
                  <stop offset="100%" stopColor={pal.tone(toneOf(si)).areaColor} stopOpacity="0" />
                </linearGradient>
              ))}
            </defs>

            <YGrid ticks={ticks} y={yAt} x0={padL} x1={width - padR} format={formatValue} grid={grid} />
            <XLabels labels={data.map((d) => formatX(d[xKey] ?? ""))} x={xAt} y={height - 10} width={iw} />

            {annotated.map((a) => (
              <g key={`an-${a.i}`} aria-hidden>
                <line
                  x1={Math.round(xAt(a.i)) + 0.5}
                  x2={Math.round(xAt(a.i)) + 0.5}
                  y1={PAD.t + 4}
                  y2={height - PAD.b}
                  stroke="rgba(255,255,255,0.14)"
                  strokeDasharray="2 3"
                />
                <circle cx={xAt(a.i)} cy={height - PAD.b} r="2" fill="rgb(115 115 115)" />
                <text
                  x={xAt(a.i)}
                  y={PAD.t - 2}
                  textAnchor={a.i === 0 ? "start" : a.i === n - 1 ? "end" : "middle"}
                  fill="rgb(140 140 140)"
                  style={{ fontSize: 10 }}
                >
                  {a.label}
                </text>
              </g>
            ))}

            {refs.map((r, k) => (
              <g key={`ref-${k}`} aria-hidden>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={Math.round(yAt(r.value)) + 0.5}
                  y2={Math.round(yAt(r.value)) + 0.5}
                  stroke="rgba(255,255,255,0.3)"
                  strokeDasharray="4 4"
                />
                {r.label && (
                  <text x={width - padR - 2} y={yAt(r.value) - 5} textAnchor="end" fill="rgb(163 163 163)" style={{ fontSize: 10, fontFeatureSettings: "'tnum'" }}>
                    {r.label}
                  </text>
                )}
              </g>
            ))}

            {/* Later series underneath, so the popout line is always on top. */}
            <g mask={scrubDim ? `url(#${uid}-scrub)` : undefined} clipPath={enter === "draw" ? `url(#${uid}-draw)` : undefined}>
            {series
              .map((s, si) => ({ s, si }))
              .reverse()
              .map(({ s, si }) => {
                const t = pal.tone(toneOf(si));
                const pts = points(si);
                const patterned = look.pattern !== "none" && toneOf(si) > 0;
                return (
                  <g
                    key={s.key}
                    className={loading ? "v-breathe" : undefined}
                    style={{ opacity: loading ? undefined : ss.opacity(s.key), transition: "opacity 250ms cubic-bezier(0.22, 1, 0.36, 1)" }}
                  >
                    {variant === "area" && (
                      <path
                        d={areaPath(pts, yAt(Math.max(min, Math.min(0, max))), smooth)}
                        fill={patterned ? fills.fill(t.stroke) : `url(#${uid}-a${si})`}
                        fillOpacity={patterned ? 0.45 : undefined}
                      />
                    )}
                    <path
                      d={smooth ? smoothPath(pts) : linePath(pts)}
                      fill="none"
                      stroke={t.stroke}
                      strokeWidth={toneOf(si) === 0 ? 2 : 1.5}
                      strokeDasharray={t.dash}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                );
              })}
            </g>

            {pulse && !loading && n > 0 && visible.length > 0 && (
              <circle className="v-line-pulse" cx={xAt(n - 1)} cy={lastY} r="3.5" fill="none" stroke={pal.tone(toneOf(lead)).stroke} strokeWidth="1.5" aria-hidden />
            )}
            {endMarker && !loading && active == null && n > 0 && visible.length > 0 && (
              <Pearl x={xAt(n - 1)} y={lastY} tone={toneOf(lead)} />
            )}

            {at != null && at < n && (
              <g
                className="motion-reduce:![transition:none]"
                style={{
                  opacity: active != null ? 1 : 0,
                  transition: active != null ? "opacity 150ms ease-out" : "opacity 200ms ease-out",
                }}
              >
                <line
                  x1={0.5}
                  x2={0.5}
                  y1={PAD.t - 6}
                  y2={height - PAD.b}
                  stroke="rgba(255,255,255,0.12)"
                  className="motion-reduce:![transition:none]"
                  style={{ transform: `translateX(${Math.round(xAt(at))}px)`, transition: glide ? `transform ${MOVE}` : "none" }}
                />
                {visible.map(({ s, si }) => (
                  <Pearl key={s.key} x={xAt(at)} y={yAt(shown[si * n + at])} tone={toneOf(si)} glide={glide} />
                ))}
              </g>
            )}

            <rect
              x={padL}
              y={0}
              width={iw}
              height={height}
              fill="transparent"
              onPointerMove={onPointer}
              onPointerDown={onPointer}
              onPointerLeave={() => setActive(null)}
            />
            {fills.defs()}
          </svg>
        )}
        {badge && width > 0 && n > 0 && !loading && visible.length > 0 && (
          // The value pill rides at the latest point and glides when new data moves it.
          <div
            aria-hidden
            className="pointer-events-none absolute right-1.5 flex items-center motion-reduce:![transition:none]"
            style={{ top: lastY, transform: "translateY(-50%)", transition: `top 500ms ${EASE}` }}
          >
            <span
              className="size-0 border-y-[4px] border-r-[5px] border-y-transparent"
              style={{ borderRightColor: pal.pop.top }}
            />
            <span
              className="rounded-[5px] px-1.5 py-[3px] text-[10.5px] font-semibold leading-none tabular-nums text-[#0c0c0d] shadow-[0_4px_10px_-4px_rgba(0,0,0,0.8)]"
              style={{ background: pal.pop.css }}
            >
              <SubtleNumber value={formatValue(lastValue)} />
            </span>
          </div>
        )}
        {tooltip && width > 0 && n > 0 && !loading && (
          <ChartTooltip
            open={active != null}
            x={xAt(active ?? n - 1)}
            y={Math.min(...visible.map(({ si }) => yAt(num(data[active ?? n - 1]?.[series[si].key]))), height)}
            bound={width}
            title={formatX(data[active ?? n - 1]?.[xKey] ?? "")}
            rows={visible.map(({ s, si }) => ({
              label: s.label,
              value: formatValue(num(data[active ?? n - 1]?.[s.key])),
              tone: toneOf(si),
            }))}
          />
        )}
      </ChartTray>
    </ChartCard>
  );
});

/** A data point: a popout pearl seated in a ring of the tray's colour; hollow for later series. */
export function Pearl({ x, y, tone: i, r = 3.5, glide = false }: { x: number; y: number; tone: number; r?: number; glide?: boolean }) {
  const pal = useChartPalette();
  const t = pal.tone(i);
  return (
    <g
      aria-hidden
      className="motion-reduce:![transition:none]"
      style={{ transform: `translate(${x}px, ${y}px)`, transition: glide ? `transform ${MOVE}` : "none" }}
    >
      <circle r={r + 2.5} fill="#0c0c0d" />
      {i === 0 ? <circle r={r} fill={pal.pearl} /> : <circle r={r - 0.75} fill="#0c0c0d" stroke={t.stroke} strokeWidth="1.5" />}
    </g>
  );
}

/** LineChart with the area variant. */
export const AreaChart = forwardRef<HTMLDivElement, Omit<LineChartProps, "variant">>(function AreaChart(props, ref) {
  return <LineChart {...props} ref={ref} variant="area" />;
});

export default LineChart;
