# Charts revamp: colour, shades and motion

Status: plan, nothing built yet. Date: 2026-12-16.

## 1. Goal

Make the void/ui charts feel as good as the best niche chart kits (Liveline, Bklit UI, beUI)
while staying minimal and in our machined material. Three things change:

1. **Colour.** Today every series is a shade of white, told apart by luminance and dash. Keep
   that as the default ("mono"), and add colour palettes with proper shade ramps, so a chart can
   be one accent in several shades, several hues, or mono.
2. **Interaction and motion.** Borrow the best ideas: value badges, crosshair-driven headers,
   pinning and hiding series, loading morphs, springs.
3. **Coverage.** Two new charts (Status bar, Funnel) and, later, a real-time Live chart.

### Licences and copyright

Liveline, Bklit UI and beUI are all MIT licensed. We take **ideas only** and write every line
ourselves in our own files and style. Ideas, layouts and interaction patterns aren't covered by
copyright; code and artwork are. No code, SVG or palette values are copied from any of them.

| Source | Licence | What we borrow (as ideas) |
| --- | --- | --- |
| Liveline (Benji Taylor) | MIT | End value badge, live pulse, header that follows the crosshair, dimmed "future", loading line that morphs into data, reference line, tight y-axis, real-time scrolling |
| Bklit UI | MIT | Hatched and dotted patterns, gradients on fills, interactive legend |
| beUI | MIT | Series pinning, bars that re-sort with springs, status bar, funnel, morphing lines on new data |

## 2. What we have today (keep all of it)

Files in `packages/ui/src/charts/`:
- **Charts:** LineChart and AreaChart, BarChart (grouped, stacked and horizontal), DonutChart and
  pie, RadarChart, ScatterChart, RadialBarChart and Sparkline.
- **Shared:** ChartCard (header, value, delta, legend, hidden data table), ChartTooltip (glides,
  rolling digits), `scale.ts` (tones, paths), `axes.tsx` and `hooks.ts` (tween, width, keyboard).

Strengths to protect:
- the machined trays and pearls
- crosshair and tooltip motion
- keyboard access
- the hidden table for screen readers
- reduced-motion handling

## 3. Design principles

- **Minimal first.** Every new feature is off by default unless it makes every chart better. The
  plot stays the quietest possible surface: faint grid, tertiary labels, no chart junk.
- **One popout.** The most important series is always the brightest thing in the plot, in any
  palette.
- **Colour never carries meaning alone.** With colour on, series still differ by shade step, and
  the second and later series keep their dash or pattern. Charts stay readable in greyscale, in
  print and for colour-blind readers.
- **Shades before hues.** The default colour mode is one accent in several shades. Several hues
  is an explicit choice.
- **Motion has a job.** Animations explain change (rise, glide, morph, re-sort) and respect
  reduced motion.

## 4. The colour system (foundation, built first)

### 4.1 Palettes

A palette is a ramp of 9 shades from deep to bright, tuned for a near-black surface
(`#0c0c0d` trays, `#151517` cards). Every ramp is our own, picked and checked by contrast, not
copied from any kit.

| Palette | Character | Brightest shade (approx.) |
| --- | --- | --- |
| `mono` (default) | Today's look: whites at stepped opacity | `#f5f5f5` |
| `amber` | Warm, matches the site accent | `#ffa62b` |
| `emerald` | Growth, uptime | `#34d399` |
| `sky` | Calm, data-heavy dashboards | `#7dd3fc` |
| `violet` | Product and AI | `#c4b5fd` |
| `rose` | Alerts, churn | `#fda4af` |
| `lime` | Terminal and dev tools | `#bef264` |

Each palette has shades `50…900`. Shade 50 is a near-invisible wash, 900 the popout. The chart
uses fixed steps: popout 900, then 600, 400 and 250 for later series. Area washes use the series'
own shade at low opacity.

### 4.2 Colour modes (one prop on every chart)

`palette` takes a palette name, a list of palettes, or a custom ramp:

- **Shades**, e.g. `palette="amber"`: every series is a shade of one hue. It's the most minimal
  colour mode and the recommended one.
- **Categorical**, e.g. `palette={["amber", "sky", "violet"]}`: one hue per series, each at its
  bright shade. Later series still get a dash or pattern.
- **Custom**, e.g. `palette={{ shades: [...9 colours] }}`: any brand colour, run through the same
  contrast checks (§4.4).
- **Mono** (the default): exactly what ships today, so nothing changes for existing users.

### 4.3 Semantic colours

Up and down (delta chips, candles, status bar, funnel drop-off) take `positive` (emerald 700),
`negative` (rose 700), `neutral` (mono 400) and `warning` (amber 700). They can be overridden
per chart. Like today, the delta chip says "up" or "down" in text, not only in colour.

### 4.4 Rules and checks

- Every shade used for a line or bar reaches at least 3:1 contrast against the tray (WCAG
  non-text contrast). Text inside charts reaches 4.5:1.
- A small script, `scripts/check-chart-palettes.ts`, computes the contrast of each ramp step
  against `#0c0c0d` and fails if a step used for marks drops below 3:1. Run it in the plan's
  verification.
- Under `forced-colors`, charts fall back to system colours.

### 4.5 How it's built

- `scale.ts` keeps `TONES` for mono, and gains `palettes.ts` with the ramps, plus
  `seriesStyle(i, palette) → { stroke, fill, area, dash, pattern }`. Charts stop reading `TONES`
  directly and call `seriesStyle` instead.
- A `ChartTheme` React context lets a whole dashboard set the palette once:
  `<ChartTheme palette="amber">…</ChartTheme>`. A chart's own prop wins over the context.
- Swatches in legends and tooltips, and the Sparkline, read the same `seriesStyle`, so colour is
  consistent everywhere.

## 5. Shared upgrades (every chart)

1. **Patterns (Bklit idea).** `pattern` is `"none"`, `"hatch"`, `"dots"`, `"grid"` or `"auto"`.
   Patterns are SVG `<pattern>`s drawn in the series' shade. `"auto"` leaves the popout series
   solid and hatches the rest. They apply to bars, donut and pie slices, radial rings, area fills
   and the funnel.
2. **Gradient fills.** `fillStyle` is `"flat"`, `"gradient"` or `"glass"`. The gradient runs top
   to bottom from the series shade to 30% of it; glass adds a 1px top highlight, our material's
   bevel.
3. **Interactive legend (all three sources).** Click a legend item to hide or show that series.
   It fades out, and the axes rescale with the existing tween. Shift-click or long-press pins a
   series: it stays bright and the others dim to 35%. Keyboard users get Enter to toggle and P
   to pin. `onSeriesToggle` and `onSeriesPin` report changes, and `hiddenSeries` and
   `pinnedSeries` let a parent control them.
4. **Loading state (Liveline idea).** `loading` shows a breathing placeholder in the chart's
   shape: a flat line, low bars or a thin ring. It morphs into the real data when `loading`
   turns false.
5. **Empty state.** `emptyText` shows a quiet message in the tray instead of a blank plot.
6. **Header value follows the crosshair (Liveline idea).** `followValue` makes the card's big
   number and caption show the hovered point, with rolling digits (our existing SubtleNumber).
   They return to the headline value on leave.

## 6. Per-chart upgrades

### Line and area
- `badge`: a value pill pinned to the right edge at the last point, with a small tail, in the
  series shade. It glides when data changes.
- `pulse`: a breathing ring on the end pearl, for "live" data.
- `scrubDim`: while the crosshair is showing, the part of the line to its right drops to 35%
  opacity.
- `referenceLines`: `[{ value, label }]`, dashed horizontal lines (target, average), labelled at
  the right edge.
- `exaggerate`: a tight y-domain, so small moves fill the height.
- `enter`: `"rise"` (today), `"draw"` (the stroke draws left to right, then the area fades in) or
  `"none"`.
- `morph`: on new data, points glide (beUI idea). Today the whole line tweens; this keeps it, and
  makes points added at the end slide in from the right instead of from zero.
- Optional `annotations`: `[{ x, label }]`, small labelled markers on the x-axis (release, incident).

### Bar
- `pattern` and `fillStyle` from §5.
- `sort`: `"none"`, `"asc"` or `"desc"`. With sorting on, bars re-sort with a spring when data
  changes (beUI idea), for horizontal ranked lists especially.
- `highlight`: a category that stays bright while the rest dim, as on hover. Useful for "this
  month".
- `valueLabels`: values on the bar ends, shown only when there's room.
- `radius`: corner rounding of the bar's data end (today it's fixed).

### Donut and pie
- `pattern` and `fillStyle` from §5.
- `padAngle`: the gap between slices (today a 2px cut).
- Hovered slice: keep the 3px lift and add a soft glow in its shade, in colour palettes only.
- `sortSlices`: largest first, with slices re-ordering on a spring when data changes.

### Radial bars (goal rings)
- Palette shades per ring, and the end of each arc gets a round cap with a small bright tip.
- `pattern` on the track for "remaining".

### Radar
- Colour fills per series at low opacity in their shade, with dashed outlines kept for later
  series.
- `levels`: the number of web rings.

### Scatter
- `palette` per series, and `sizeKey` bubbles keep their stepped shades.
- `trendLine`: a least-squares line in the series' shade, dashed.

### Sparkline
- `palette`, `badge` (a tiny last value at the end) and `pulse`.
- `variant` gains `"area"` with a gradient.

## 7. New charts

### Status bar (beUI idea, our build)
An uptime history: one thin bar per day or hour, coloured by status (`ok`, `degraded`, `down`,
`unknown`) using the semantic colours, with patterns for colour-blind safety. Hovering a bar
shows the tooltip with period, status and note. An optional uptime percentage sits in the
header. Arrow keys inspect bars. It uses ChartCard and the hidden table.

Props:
- `data: { time, status, note? }[]`
- `statuses` (custom labels and colours)
- `barGap`, `height`
- `palette`
- `showUptime`

### Funnel (beUI idea, our build)
Stages as curved, machined segments, vertical or horizontal, narrowing by value. Each step
shows count, conversion from the first stage and drop-off from the previous. Numbers count up on
mount. Shades step down by stage, or `pattern` for later stages.

Props:
- `data: { label, value }[]`
- `orientation`
- `curve`
- `showConversion`
- `palette`
- `pattern`

### Later: Live chart (Liveline idea, our build)
A canvas line that scrolls in real time:
- a value badge, pulse and momentum arrows
- time-window buttons
- `paused` and `loading`

It's a separate phase because it's a different engine (canvas plus interpolation), not SVG.

## 8. Props panel, registry and presentation

- Every new prop gets a `propDefs` entry in `apps/docs/src/registry/index.ts`. Palette is a
  `select`, plus a `color` for custom. Patterns, fill style, badge, pulse, follow value,
  scrub dim, loading, enter and sort get their own controls.
- `ChartsDemo` gains a palette switcher row (Mono, Amber, Emerald, Sky, Violet, Rose, Lime and
  Categorical) above the grid, so the whole dashboard re-themes at once.
- **New components follow AGENTS.md.**
  - Status bar and Funnel go in `packages/ui/src/charts/`, exported from `index.ts`, with
    registry entries.
  - Each goes in the "Data Display" presentation group, with a renderer case and the NEW badge.
  - Then rebuild the registry JSON.
- Update the charts registry description and `catalog.md` for the void skill.

## 9. Phases

Each phase ends with the checks in §10. Phases 1 and 2 are the base; after that, any order works.

1. **Colour foundation.** `palettes.ts`, `seriesStyle`, `ChartTheme`, semantic colours, the
   contrast check script, and moving every chart onto `seriesStyle`. Mono stays pixel-identical.
2. **Shared upgrades.** Patterns, fill styles, the interactive legend (hide and pin), loading and
   empty states, follow value.
3. **Line and area.** Badge, pulse, scrub dim, reference lines, exaggerate, enter modes, morph,
   annotations.
4. **Bar, donut and radial.** Sort with springs, highlight, value labels, radius, pad angle, glow,
   ring caps.
5. **Radar, scatter and sparkline.** Fills, trend line, sparkline badge, pulse and area.
6. **New charts.** Status bar and Funnel, through every AGENTS.md step.
7. **Docs and demo.** The palette switcher in ChartsDemo, propDefs, registry JSON, descriptions.
8. **Later.** The Live chart.

## 10. Verification

- Typecheck `packages/ui` and `apps/docs` (`npx tsc --noEmit`).
- Run the palette contrast script.
- `/present/charts`: screenshot every chart in mono plus two palettes; hover, keyboard through,
  toggle and pin series, and switch `loading` on and off.
- Mono before and after: compare screenshots to confirm nothing changed when no palette is set.
- Reduced motion on: no rises, draws, springs or pulses, only fades.
- Screen reader: hidden tables still list visible series, and hidden series are marked.
- `/present/status-bar` and `/present/funnel` return 200 and render.

## 11. Risks and decisions to confirm

- **Default stays mono.** Existing users see no change unless they opt into a palette. Confirm,
  or pick amber as the new default.
- **Exact ramps.** The shade values get tuned by eye against the trays in phase 1; the hues in
  §4.1 are starting points.
- **Prop count.** Many new props. The props panel groups them under headings (Colour, Motion,
  Interaction) to stay usable.
- **Live chart.** Builds last, as its own component, so the SVG charts stay light.
