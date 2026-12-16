"use client";

import { useEffect, useRef, useState } from "react";
import { Funnel, LiveChart, StatusBar, type LivePoint, type StatusDatum } from "@ui/charts";

// Demo data for the Status bar and Funnel pages. Deterministic, so the page looks the same on
// every load.

const DAY = 86_400_000;
const END = Date.UTC(2026, 11, 16);
const fmtDay = (t: string | number) => new Date(Number(t)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function uptimeDays(n: number): StatusDatum[] {
  const incidents: Record<number, Omit<StatusDatum, "time">> = {
    11: { status: "degraded", note: "Elevated API latency, p95 above 2s for 40 min" },
    12: { status: "degraded", note: "Queue backlog while a replica rebuilt" },
    27: { status: "down", note: "Database failover, 18 min of errors" },
    44: { status: "unknown", note: "Monitoring agent offline" },
    63: { status: "degraded", note: "Slow image uploads in one region" },
    80: { status: "down", note: "Bad deploy rolled back after 9 min" },
  };
  return Array.from({ length: n }, (_, i) => ({
    time: END - (n - 1 - i) * DAY,
    ...(incidents[i] ?? { status: "ok" as const }),
  }));
}

export function StatusBarDemo(props: Record<string, unknown>) {
  const days = (props.days as number) ?? 90;
  return (
    <div className="flex w-full justify-center p-6">
      <StatusBar
        label="API"
        description="api.example.com"
        size="lg"
        data={uptimeDays(days)}
        formatTime={fmtDay}
        startLabel={`${days} days ago`}
        endLabel="Today"
        {...props}
      />
    </div>
  );
}

const STAGES = [
  { label: "Visited", value: 48_210 },
  { label: "Signed up", value: 12_940 },
  { label: "Activated", value: 7_385 },
  { label: "Trial", value: 3_120 },
  { label: "Paid", value: 1_046 },
];

export function FunnelDemo(props: Record<string, unknown>) {
  return (
    <div className="flex w-full justify-center p-6">
      <Funnel label="Signup funnel" description="Last 30 days" value="2.2%" valueCaption="visit to paid" size="lg" data={STAGES} {...props} />
    </div>
  );
}

// ── Live chart ──────────────────────────────────────────────────
// A random walk with drift and the odd spike, one point per tick. It backfills five minutes of
// history on mount, so every window has data from the first frame.


function walk(prev: number, volatility: number) {
  const shock = Math.random() < 0.04 ? (Math.random() - 0.5) * volatility * 8 : 0;
  const pull = (120 - prev) * 0.02;
  return Math.max(5, prev + (Math.random() - 0.5) * volatility * 2 + pull + shock);
}

export function LiveChartDemo(props: Record<string, unknown>) {
  const tick = (props.tickMs as number) ?? 600;
  const volatility = (props.volatility as number) ?? 2;
  const paused = (props.paused as boolean) ?? false;
  // Random history is made after mount, so the server and client render the same thing.
  const [data, setData] = useState<LivePoint[]>([]);
  useEffect(() => {
    const now = Date.now();
    const out: LivePoint[] = [];
    let v = 120;
    for (let t = now - 300_000; t <= now; t += 600) {
      v = walk(v, 2);
      out.push({ time: t, value: v });
    }
    setData(out);
  }, []);
  const vol = useRef(volatility);
  vol.current = volatility;
  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setData((d) => {
        if (!d.length) return d;
        const next = [...d, { time: Date.now(), value: walk(d[d.length - 1].value, vol.current) }];
        // Keep a little over the widest window.
        const cut = Date.now() - 330_000;
        return next[0].time < cut ? next.filter((p) => p.time >= cut) : next;
      });
    }, tick);
    return () => clearInterval(id);
  }, [tick, paused]);
  return (
    <div className="flex w-full justify-center p-6">
      <LiveChart
        label="Requests per second"
        description="api.example.com · edge"
        size="lg"
        data={data}
        formatValue={(v) => v.toFixed(v < 100 ? 1 : 0)}
        {...props}
      />
    </div>
  );
}
