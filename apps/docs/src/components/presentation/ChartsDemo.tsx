"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AreaChart, LineChart } from "@ui/charts/LineChart";
import { BarChart } from "@ui/charts/BarChart";
import { ChartCard, type ChartSize } from "@ui/charts/ChartCard";
import { DonutChart } from "@ui/charts/DonutChart";
import { RadarChart } from "@ui/charts/RadarChart";
import { RadialBarChart } from "@ui/charts/RadialBarChart";
import { ScatterChart } from "@ui/charts/ScatterChart";
import { Sparkline } from "@ui/charts/Sparkline";
import { ChartTheme } from "@ui/charts/theme";
import type { ChartFillStyle, ChartPattern } from "@ui/charts/style";
import { PALETTE_BASE, type ChartPaletteInput, type ChartPaletteName } from "@ui/charts/palettes";

// The /present showcase for the charts: a quiet product dashboard where every chart type appears
// once, with real-looking numbers. The tweaker can focus one type, and "shuffle" swaps in a second
// data set so the glide between values is visible.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = ["00:00", "02:00", "04:00", "06:00", "08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00", "22:00"];

// A small seeded generator, so the second data set is the same on every toggle.
function rng(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function build(seed: number) {
  const rand = rng(seed || 1);
  const vary = (v: number, spread = 0.18) => (seed ? Math.round(v * (1 - spread / 2 + rand() * spread) * 10) / 10 : v);

  const revenueThis = [42.1, 46.8, 44.9, 52.3, 57.6, 61.2, 58.7, 66.4, 71.9, 77.5, 83.2, 91.4].map((v) => vary(v));
  const revenueLast = [31.2, 33.8, 35.9, 37.4, 40.6, 42.9, 43.8, 46.5, 49.7, 52.1, 54.6, 58.3].map((v) => vary(v));
  const revenue = MONTHS.map((m, i) => ({ month: m, thisYear: revenueThis[i], lastYear: revenueLast[i] }));

  const signups = DAYS.map((d, i) => ({
    day: d,
    thisWeek: Math.round(vary([182, 214, 236, 198, 251, 143, 121][i], 0.4)),
    lastWeek: Math.round(vary([164, 190, 201, 212, 219, 131, 104][i], 0.4)),
  }));

  const plans = MONTHS.map((m, i) => ({
    month: m,
    team: Math.round(vary(92 + i * 9 + (i % 3) * 4, 0.3)),
    pro: Math.round(vary(310 + i * 24 + (i % 4) * 9, 0.3)),
    free: Math.round(vary(640 + i * 38 + (i % 2) * 22, 0.3)),
  }));

  const pages = [
    { page: "/pricing", views: 4210 },
    { page: "/docs/getting-started", views: 3480 },
    { page: "/blog/machined-ui", views: 2130 },
    { page: "/changelog", views: 1640 },
    { page: "/careers", views: 820 },
  ]
    .map((p) => ({ ...p, views: Math.round(vary(p.views, 0.5)) }))
    .sort((a, b) => b.views - a.views);

  const traffic = [
    { label: "Organic search", value: 4820 },
    { label: "Direct", value: 2950 },
    { label: "Referral", value: 1730 },
    { label: "Social", value: 980 },
    { label: "Email", value: 520 },
  ].map((t) => ({ ...t, value: Math.round(vary(t.value, 0.5)) }));

  const goals = [
    { label: "Revenue", value: 82 },
    { label: "Activation", value: 64 },
    { label: "Retention", value: 91 },
    { label: "NPS", value: 47 },
  ].map((g) => ({ ...g, value: Math.min(100, Math.round(vary(g.value, 0.5))) }));

  const latency = HOURS.map((h, i) => ({
    hour: h,
    p50: Math.round(vary([118, 112, 109, 121, 138, 152, 149, 144, 141, 137, 128, 124][i], 0.25)),
    p95: Math.round(vary([212, 204, 198, 226, 268, 301, 288, 276, 270, 259, 241, 233][i], 0.25)),
  }));

  const plansRadar = ["Speed", "Storage", "Security", "Support", "Integrations", "Price"].map((axis, i) => ({
    axis,
    team: Math.round(vary([88, 72, 94, 81, 76, 58][i], 0.3)),
    pro: Math.round(vary([74, 55, 70, 62, 68, 84][i], 0.3)),
  }));

  const deals = rng(seed + 11);
  const points = (count: number, xBase: number, yBase: number) =>
    Array.from({ length: count }, (_, i) => {
      const x = Math.round(xBase + deals() * 50);
      return { x, y: Math.round(yBase + x * (0.6 + deals() * 0.9) + deals() * 18), z: Math.round(5 + deals() * 60), label: `Deal ${i + 1}` };
    });

  const kpi = {
    users: [9.8, 10.1, 10.4, 10.2, 10.9, 11.3, 11.1, 11.8, 12.2, 12.0, 12.5, 12.84].map((v) => vary(v, 0.08)),
    churn: [2.4, 2.3, 2.35, 2.2, 2.1, 2.15, 2.0, 1.95, 2.0, 1.9, 1.85, 1.8].map((v) => vary(v, 0.1)),
    requests: [1.4, 1.6, 1.5, 1.8, 1.7, 1.9, 2.1, 1.9, 2.0, 2.2, 2.1, 2.4].map((v) => vary(v, 0.2)),
  };

  return {
    revenue,
    signups,
    plans,
    pages,
    traffic,
    goals,
    latency,
    plansRadar,
    inbound: points(12, 6, 18),
    outbound: points(10, 20, 8),
    kpi,
  };
}

const pctDelta = (series: number[]) => {
  const a = series[series.length - 2];
  const b = series[series.length - 1];
  return a ? ((b - a) / a) * 100 : 0;
};

type ChartType = "all" | "line" | "area" | "bar" | "stacked" | "horizontal" | "donut" | "radar" | "scatter" | "radial" | "sparkline";

const CATEGORICAL: ChartPaletteName[] = ["amber", "sky", "violet", "emerald"];
const SWITCHER: { name: string; label: string }[] = [
  { name: "mono", label: "Mono" },
  { name: "amber", label: "Amber" },
  { name: "emerald", label: "Emerald" },
  { name: "sky", label: "Sky" },
  { name: "violet", label: "Violet" },
  { name: "rose", label: "Rose" },
  { name: "lime", label: "Lime" },
  { name: "categorical", label: "Categorical" },
];

/** A row of colour chips that re-themes the whole dashboard. */
function PaletteSwitcher({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const current = SWITCHER.find((p) => p.name === value)?.label ?? `Custom ${value}`;
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <div
        role="radiogroup"
        aria-label="Chart palette"
        className="flex items-center gap-1 rounded-full border border-white/[0.06] bg-[#0c0c0d] p-1 shadow-[inset_0_1px_3px_rgba(0,0,0,0.8),0_1px_0_rgba(255,255,255,0.04)]"
      >
        {SWITCHER.map((p) => {
          const on = p.name === value;
          const bg =
            p.name === "categorical"
              ? `conic-gradient(${CATEGORICAL.map((c, i) => `${PALETTE_BASE[c]} ${i * 25}% ${(i + 1) * 25}%`).join(", ")})`
              : PALETTE_BASE[p.name as ChartPaletteName];
          return (
            <button
              key={p.name}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={p.label}
              title={p.label}
              onClick={() => onChange(p.name)}
              className={
                "grid size-7 place-items-center rounded-full outline-none transition-colors duration-150 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40 " +
                (on ? "bg-white/[0.07]" : "hover:bg-white/[0.04]")
              }
            >
              <span
                aria-hidden
                className="size-3.5 rounded-full shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_1px_2px_rgba(0,0,0,0.6)] transition-transform duration-150"
                style={{ background: bg, transform: on ? "scale(1.12)" : undefined, opacity: on ? 1 : 0.7 }}
              />
            </button>
          );
        })}
      </div>
      <span className="text-xs text-neutral-500">
        Palette <span className="text-neutral-300">{current}</span>
      </span>
    </div>
  );
}

export function ChartsDemo(props: Record<string, unknown>) {
  const type = (props.type as ChartType) ?? "all";
  const curve = (props.curve as "smooth" | "linear") ?? "smooth";
  const grid = (props.grid as boolean) ?? true;
  const legend = (props.legend as boolean) ?? true;
  const shuffle = (props.shuffle as boolean) ?? false;
  const deltas = (props.deltas as boolean) ?? false;
  const focusSize = ((props.size as ChartSize) ?? "lg") as ChartSize;
  const d = useMemo(() => build(shuffle ? 7 : 0), [shuffle]);
  // "categorical" shows one hue per series; any other name is shades of one hue.
  const propPalette = (props.palette as string) ?? "mono";
  const customColor = ((props.customColor as string) ?? "#ff8a3d").trim();
  // The switcher row above the dashboard re-themes everything at once; changing the panel wins
  // again. Palette "custom" builds shades from the colour picker.
  const [picked, setPicked] = useState<string | null>(null);
  useEffect(() => setPicked(null), [propPalette, customColor]);
  const paletteName = picked ?? (propPalette === "custom" && /^#[0-9a-f]{6}$/i.test(customColor) ? customColor : propPalette);
  const palette: ChartPaletteInput =
    paletteName === "categorical" ? CATEGORICAL : paletteName.startsWith("#") ? (paletteName as `#${string}`) : (paletteName as ChartPaletteName);

  const all = type === "all";
  const size: ChartSize = all ? "fluid" : focusSize;
  // Phase 2 looks and states, shared by every chart.
  const look = {
    pattern: (props.pattern as ChartPattern) ?? "none",
    fillStyle: (props.fillStyle as ChartFillStyle) ?? "flat",
    loading: (props.loading as boolean) ?? false,
  };
  const followValue = (props.followValue as boolean) ?? false;
  const shared = { grid, legend, size, ...look };
  // Phase 3 line options, demoed on the revenue chart.
  const lineOpts = {
    badge: (props.badge as boolean) ?? false,
    pulse: (props.pulse as boolean) ?? false,
    scrubDim: (props.scrubDim as boolean) ?? false,
    exaggerate: (props.exaggerate as boolean) ?? false,
    enter: (props.enter as "rise" | "draw" | "none") ?? "rise",
  };
  const showRef = (props.referenceLine as boolean) ?? false;
  // Phase 4: bars, donut and rings.
  const barOpts = {
    sort: (props.sort as "none" | "asc" | "desc") ?? "none",
    valueLabels: (props.valueLabels as boolean) ?? false,
    radius: (props.radius as number) ?? 4,
  };
  const highlightDay = (props.highlight as boolean) ? "Fri" : undefined;
  const donutOpts = { sortSlices: (props.sortSlices as boolean) ?? false, padAngle: (props.padAngle as number) || undefined };
  // Phase 5: radar, scatter and sparklines.
  const radarOpts = { web: (props.web as "polygon" | "circle") ?? "polygon", levelLabels: (props.levelLabels as boolean) ?? false };
  const trendLine = (props.trendLine as boolean) ?? false;
  const sparkOpts = {
    badge: (props.sparkBadge as boolean) ?? false,
    pulse: (props.sparkPulse as boolean) ?? false,
    extremes: (props.sparkExtremes as boolean) ?? false,
  };
  const ringOpts = { tip: (props.ringTip as boolean) ?? false, trackPattern: (props.trackPattern as boolean) ?? false };
  const showNotes = (props.annotations as boolean) ?? false;
  // Live data: a new month lands every two seconds, up to two years, then it starts over.
  const live = (props.liveData as boolean) ?? false;
  const [extra, setExtra] = useState<{ month: string; thisYear: number; lastYear: number }[]>([]);
  useEffect(() => {
    if (!live) {
      setExtra([]);
      return;
    }
    const id = setInterval(() => {
      setExtra((xs) => {
        if (xs.length >= 12) return [];
        const prev = xs[xs.length - 1] ?? d.revenue[d.revenue.length - 1];
        const k = xs.length + 1;
        return [
          ...xs,
          {
            month: `M${12 + k}`,
            thisYear: Math.max(20, prev.thisYear + (Math.sin(k * 1.7) * 6 + 2.5)),
            lastYear: Math.max(15, prev.lastYear + (Math.cos(k * 1.3) * 3 + 1.5)),
          },
        ];
      });
    }, 2000);
    return () => clearInterval(id);
  }, [live, d]);
  const revenueData = extra.length ? [...d.revenue, ...extra] : d.revenue;
  const revenueNow = revenueData[revenueData.length - 1].thisYear;
  const latencyNow = d.latency[d.latency.length - 1].p50;

  const charts: Record<Exclude<ChartType, "all">, ReactNode> = {
    area: (
      <AreaChart
        {...shared}
        followValue={followValue}
        label="Revenue"
        description="Monthly recurring, thousands of dollars"
        value={`$${revenueNow.toFixed(1)}k`}
        valueCaption={extra.length ? String(revenueData[revenueData.length - 1].month) : "December"}
        delta={deltas ? pctDelta(d.revenue.map((r) => r.thisYear)) : undefined}
        data={revenueData}
        xKey="month"
        {...lineOpts}
        referenceLines={showRef ? [{ value: 70, label: "Target $70k" }] : undefined}
        annotations={showNotes ? [{ x: "Apr", label: "Launch" }, { x: "Sep", label: "Pricing" }] : undefined}
        series={[
          { key: "thisYear", label: "This year" },
          { key: "lastYear", label: "Last year" },
        ]}
        curve={curve}
        height={all ? 244 : 220}
        formatValue={(v) => `$${Math.round(v)}k`}
      />
    ),
    donut: (
      <DonutChart
        {...look}
        {...donutOpts}
        size={size}
        legend={legend}
        label="Traffic sources"
        description="Sessions, last 30 days"
        data={d.traffic}
        diameter={152}
        thickness={18}
        centerLabel="sessions"
      />
    ),
    bar: (
      <BarChart
        {...shared}
        {...barOpts}
        followValue={followValue}
        label="Signups"
        description="This week against last"
        data={d.signups}
        xKey="day"
        highlight={highlightDay}
        series={[
          { key: "thisWeek", label: "This week" },
          { key: "lastWeek", label: "Last week" },
        ]}
        height={176}
      />
    ),
    radial: (
      <RadialBarChart
        {...look}
        {...ringOpts}
        size={size}
        label="Quarterly goals"
        description="Progress to target"
        data={d.goals}
        diameter={196}
        centerValue={`${Math.round(d.goals.reduce((a, g) => a + g.value, 0) / d.goals.length)}%`}
        centerLabel="average"
      />
    ),
    radar: (
      <RadarChart
        {...look}
        {...radarOpts}
        size={size}
        legend={legend}
        label="Plan comparison"
        description="Scored out of 100"
        data={d.plansRadar}
        xKey="axis"
        series={[
          { key: "team", label: "Team" },
          { key: "pro", label: "Pro" },
        ]}
        max={100}
        height={228}
      />
    ),
    line: (
      <LineChart
        {...shared}
        followValue={followValue}
        label="API latency"
        description="Milliseconds, last 24 hours"
        value={`${latencyNow} ms`}
        valueCaption="p50 now"
        delta={deltas ? pctDelta(d.latency.map((l) => l.p50)) : undefined}
        higherIsBetter={false}
        data={d.latency}
        xKey="hour"
        series={[
          { key: "p50", label: "p50" },
          { key: "p95", label: "p95" },
        ]}
        curve={curve}
        height={150}
      />
    ),
    scatter: (
      <ScatterChart
        {...shared}
        trendLine={trendLine}
        label="Deals closed"
        description="Size against time to close"
        series={[
          { key: "inbound", label: "Inbound", points: d.inbound },
          { key: "outbound", label: "Outbound", points: d.outbound },
        ]}
        xLabel="Days to close"
        yLabel="Deal size"
        zLabel="Seats"
        formatY={(v) => `$${v}k`}
        height={196}
      />
    ),
    horizontal: (
      <BarChart
        {...shared}
        {...barOpts}
        followValue={followValue}
        label="Top pages"
        description="Views, last 7 days"
        orientation="horizontal"
        data={d.pages}
        xKey="page"
        series={[{ key: "views", label: "Views" }]}
        formatValue={(v) => Math.round(v).toLocaleString("en-US")}
      />
    ),
    stacked: (
      <BarChart
        {...shared}
        {...barOpts}
        followValue={followValue}
        label="Accounts by plan"
        description="Active accounts at month end"
        stacked
        data={d.plans}
        xKey="month"
        series={[
          { key: "team", label: "Team" },
          { key: "pro", label: "Pro" },
          { key: "free", label: "Free" },
        ]}
        height={200}
      />
    ),
    sparkline: <KpiTiles sparkOpts={sparkOpts} d={d} size={size} deltas={deltas} />,
  };

  if (!all) {
    return (
      <ChartTheme palette={palette}>
        <div className="flex w-full justify-center p-6">{charts[type] ?? charts.area}</div>
      </ChartTheme>
    );
  }

  return (
    <ChartTheme palette={palette}>
    <div className="@container w-full max-w-[1120px] p-2 sm:p-6">
      <PaletteSwitcher value={paletteName} onChange={setPicked} />
      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-6 [&>div>*]:h-full">
        <KpiTiles sparkOpts={sparkOpts} d={d} size="fluid" deltas={deltas} />
        <div className="@3xl:col-span-4">{charts.area}</div>
        <div className="@3xl:col-span-2">{charts.donut}</div>
        <div className="@3xl:col-span-2">{charts.bar}</div>
        <div className="@3xl:col-span-2">{charts.radial}</div>
        <div className="@3xl:col-span-2">{charts.radar}</div>
        <div className="@3xl:col-span-2">{charts.line}</div>
        <div className="@3xl:col-span-2">{charts.scatter}</div>
        <div className="@3xl:col-span-2">{charts.horizontal}</div>
        <div className="@3xl:col-span-6">{charts.stacked}</div>
      </div>
    </div>
    </ChartTheme>
  );
}

type SparkOpts = { badge: boolean; pulse: boolean; extremes: boolean };

function KpiTiles({ d, size, deltas, sparkOpts }: { d: ReturnType<typeof build>; size: ChartSize; deltas: boolean; sparkOpts: SparkOpts }) {
  const { users, churn, requests } = d.kpi;
  const tiles = (
    <>
      <ChartCard
        size={size}
        label="Active users"
        description="Monthly"
        value={Math.round(users[users.length - 1] * 1000).toLocaleString("en-US")}
        delta={deltas ? pctDelta(users) : undefined}
      >
        <Sparkline className="mt-4" data={users} variant="area" {...sparkOpts} label="Active users over 12 months" />
      </ChartCard>
      <ChartCard
        size={size}
        label="Churn"
        description="Accounts lost per month"
        value={`${churn[churn.length - 1].toFixed(1)}%`}
        delta={deltas ? churn[churn.length - 1] - churn[churn.length - 2] : undefined}
        formatDelta={(v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(2)} pts`}
        higherIsBetter={false}
      >
        <Sparkline className="mt-4" data={churn} {...sparkOpts} formatValue={(v) => `${v.toFixed(1)}%`} label="Churn over 12 months" />
      </ChartCard>
      <ChartCard
        size={size}
        label="Requests"
        description="API calls per day"
        value={`${requests[requests.length - 1].toFixed(1)}M`}
        delta={deltas ? pctDelta(requests) : undefined}
      >
        <Sparkline className="mt-4" data={requests} variant="bar" badge={sparkOpts.badge} label="API requests over 12 days" />
      </ChartCard>
    </>
  );
  if (size === "fluid") {
    return <div className="grid grid-cols-1 gap-4 @xl:grid-cols-3 @3xl:col-span-6">{tiles}</div>;
  }
  return <div className="flex flex-wrap justify-center gap-4">{tiles}</div>;
}

export default ChartsDemo;
