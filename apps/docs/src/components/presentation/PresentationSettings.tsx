"use client";

// The /present canvas settings panel, in the void-ui material
// (packages/ui/src/primitives/context.md §1–§3):
// a raised panel with the top-lit bevel and prismatic edge, a close socket,
// background modes as a well with a raised segment that slides to the
// choice, colour presets as round sockets whose chosen disc rises, and the
// toggles as machined switches in a recessed tray. The type is inherited
// sans in sentence case: no tracked uppercase labels, no glass.

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { Button } from "@ui/primitives/Button";
import { Switch } from "@ui/animated/Switch";
import { usePresentationStore, type BackgroundMode } from "@/lib/presentation/store";
import { usePresentationSettings } from "./hooks/usePresentationSettings";
import { useCanvasColor } from "@/lib/presentation/canvas";

/* §2 canonical values */
const SURFACE_RAISED = "linear-gradient(180deg, #1b1b1d 0%, #151516 100%)";
const SURFACE_TRAY = "#0c0c0d";
const SURFACE_WELL = "#070707";
const SHADOW_RAISED =
  "inset 0 1.5px 0 0 rgba(255,255,255,0.08), inset 0 -1px 0 0 rgba(0,0,0,0.5), 0 14px 30px -10px rgba(0,0,0,0.5), 0 1px 4px -1px rgba(0,0,0,0.35)";
const SHADOW_OVERLAY =
  "inset 0 1.5px 0 0 rgba(255,255,255,0.08), inset 0 -1.5px 0 0 rgba(0,0,0,0.45), 0 40px 100px -20px rgba(0,0,0,0.9), 0 8px 24px -6px rgba(0,0,0,0.7)";
const SHADOW_WELL = "inset 0 1.5px 3px rgba(0,0,0,0.85), 0 1px 0 rgba(255,255,255,0.05)";
const SHADOW_POPOUT =
  "inset 0 1px 0 rgba(255,255,255,0.9), inset 0 -1px 0 rgba(0,0,0,0.18), 0 1px 2px rgba(0,0,0,0.6), 0 4px 10px -2px rgba(0,0,0,0.5)";
const PRISMATIC =
  "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.18) 25%, rgba(255,255,255,0.32) 50%, rgba(255,255,255,0.18) 75%, transparent 100%)";
const EASE_OUT = [0.32, 0.72, 0, 1] as const;
const EASE_IN = [0.4, 0, 1, 1] as const;
const SPRING_CONTROL = { type: "spring", stiffness: 500, damping: 32 } as const;
const FOCUS_RING = "focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-white/40";

/* A small monochrome preview of each background, so the choice reads at a glance */
const backgrounds: Array<{ value: BackgroundMode; label: string; preview: React.CSSProperties }> = [
  { value: "solid", label: "Solid", preview: { background: "#141415" } },
  {
    value: "noise",
    label: "Noise",
    preview: {
      backgroundColor: "#141415",
      backgroundImage:
        "radial-gradient(rgba(255,255,255,0.09) 0.6px, transparent 0.8px), radial-gradient(rgba(255,255,255,0.06) 0.6px, transparent 0.8px)",
      backgroundSize: "3px 3px, 5px 5px",
      backgroundPosition: "0 0, 1px 2px",
    },
  },
  {
    value: "grid",
    label: "Grid",
    preview: {
      backgroundColor: "#141415",
      backgroundImage:
        "linear-gradient(rgba(255,255,255,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.08) 1px, transparent 1px)",
      backgroundSize: "8px 8px",
    },
  },
  {
    value: "dotGrid",
    label: "Dot grid",
    preview: {
      backgroundColor: "#141415",
      backgroundImage: "radial-gradient(rgba(255,255,255,0.22) 0.8px, transparent 1px)",
      backgroundSize: "7px 7px",
    },
  },
  { value: "gradient", label: "Gradient", preview: { background: "linear-gradient(180deg, #232325 0%, #0d0d0e 100%)" } },
  {
    value: "aurora",
    label: "Aurora",
    preview: {
      backgroundColor: "#111112",
      backgroundImage:
        "radial-gradient(60% 90% at 25% 20%, rgba(255,255,255,0.12), transparent 70%), radial-gradient(50% 80% at 80% 80%, rgba(255,255,255,0.07), transparent 70%)",
    },
  },
];

const colourGroups = [
  {
    group: "Blacks and greys",
    colors: [
      { color: "#0a0a0a", label: "Void" },
      { color: "#111111", label: "Obsidian" },
      { color: "#161616", label: "Graphite" },
      { color: "#1c1c1c", label: "Smoke" },
      { color: "#222222", label: "Iron" },
      { color: "#2a2a2a", label: "Ash" },
    ],
  },
  {
    group: "Light neutrals",
    colors: [
      { color: "#fafafa", label: "Paper white" },
      { color: "#f2f2f2", label: "Fog" },
      { color: "#ebebeb", label: "Studio" },
      { color: "#dedede", label: "Cloud" },
      { color: "#cfcfcf", label: "Silver" },
      { color: "#b9b9b9", label: "Pewter" },
    ],
  },
  {
    group: "Warm lights",
    colors: [
      { color: "#f8f4ec", label: "Linen" },
      { color: "#efe6d6", label: "Parchment" },
      { color: "#e8dcc6", label: "Oat" },
      { color: "#f1e4dc", label: "Shell" },
      { color: "#ecdcd8", label: "Blush" },
      { color: "#e5d8c0", label: "Sandstone" },
    ],
  },
  {
    group: "Cool lights",
    colors: [
      { color: "#f1f4f8", label: "Frost" },
      { color: "#e5ebf2", label: "Mist" },
      { color: "#dce5ef", label: "Sky" },
      { color: "#e7e5f2", label: "Lilac" },
      { color: "#e2ede6", label: "Mint" },
      { color: "#dce6e0", label: "Sage" },
    ],
  },
  {
    group: "Cherry",
    colors: [
      { color: "#120808", label: "Blood" },
      { color: "#1a0a0a", label: "Ember" },
      { color: "#1f0d0d", label: "Garnet" },
      { color: "#241010", label: "Crimson" },
      { color: "#2a1212", label: "Cherry" },
      { color: "#311515", label: "Rose iron" },
    ],
  },
  {
    group: "Blues and purples",
    colors: [
      { color: "#080d18", label: "Abyss" },
      { color: "#0a0f1e", label: "Navy" },
      { color: "#0d1128", label: "Deep blue" },
      { color: "#10111f", label: "Dusk" },
      { color: "#13111c", label: "Plum" },
      { color: "#180f28", label: "Cosmos" },
    ],
  },
  {
    group: "Greens",
    colors: [
      { color: "#080e09", label: "Pine" },
      { color: "#0d1410", label: "Moss" },
      { color: "#0e1a0f", label: "Forest" },
      { color: "#111f12", label: "Fern" },
      { color: "#132215", label: "Sage" },
      { color: "#152918", label: "Malachite" },
    ],
  },
  {
    group: "Ambers and browns",
    colors: [
      { color: "#100d08", label: "Pitch" },
      { color: "#16110a", label: "Walnut" },
      { color: "#1a140c", label: "Umber" },
      { color: "#1e170e", label: "Bourbon" },
      { color: "#221a10", label: "Tawny" },
      { color: "#271e12", label: "Sand dune" },
    ],
  },
];

const allColours = colourGroups.flatMap((g) => g.colors);

/* The machined cut line (§4 Separator): a light hairline over a dark one */
function CutLine({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`h-px w-full ${className}`} style={{ background: "linear-gradient(rgba(255,255,255,0.06) 50%, rgba(0,0,0,0.5) 50%)" }} />
  );
}

function SectionHeader({ title, meta }: { title: string; meta?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h3 className="text-sm font-medium tracking-tight text-neutral-100">{title}</h3>
      {meta ? <span className="truncate text-xs text-neutral-500">{meta}</span> : null}
    </div>
  );
}

export function PresentationSettings() {
  const open = usePresentationStore((state) => state.settingsOpen);
  const toggleSettings = usePresentationStore((state) => state.toggleSettings);
  const { settings, updateSettings, resetPresentation } = usePresentationSettings();
  const reduced = useReducedMotion();

  // "Match component": components made for a light surface bring their own canvas
  // (lib/presentation/canvas.ts). Picking a swatch switches to your colour everywhere.
  const matching = settings.canvasMode !== "custom";
  const canvas = useCanvasColor();
  const currentColour = allColours.find((c) => c.color === canvas.color);
  const colourName = currentColour ? currentColour.label : canvas.color;

  const toggles: Array<{ key: keyof typeof settings; label: string; description: string }> = [
    { key: "showSafeArea", label: "Safe area", description: "Margins to keep content inside" },
    { key: "showRulers", label: "Rulers", description: "Pixel rulers on the canvas edges" },
    { key: "showGuides", label: "Guides", description: "Centre lines through the canvas" },
    { key: "showFPS", label: "FPS monitor", description: "Frame rate in the corner" },
    { key: "reduceMotion", label: "Reduce motion", description: "Calmer previews" },
    { key: "playTactileSounds", label: "Click sounds", description: "Soft feedback on press" },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.section
          role="dialog"
          aria-modal="true"
          aria-labelledby="presentation-settings-title"
          // Above the props tweaker (z-50, also pinned right): the panel just opened wins
          className="font-inter fixed right-4 top-20 z-[60] flex w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-white/[0.08]"
          style={{ maxHeight: "calc(100dvh - 6rem)", background: SURFACE_RAISED, boxShadow: SHADOW_OVERLAY }}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)", transition: { duration: 0.26, ease: EASE_OUT } }}
          exit={reduced ? { opacity: 0, transition: { duration: 0.18 } } : { opacity: 0, y: 8, scale: 0.98, filter: "blur(4px)", transition: { duration: 0.18, ease: EASE_IN } }}
        >
          {/* Prismatic top edge */}
          <span aria-hidden className="pointer-events-none absolute inset-x-6 top-0 h-[1.5px]" style={{ background: PRISMATIC }} />

          {/* Header */}
          <div className="flex shrink-0 items-start justify-between gap-4 px-5 pb-4 pt-5">
            <div className="min-w-0">
              <h2 id="presentation-settings-title" className="text-base font-semibold tracking-[-0.02em] text-neutral-100">
                Settings
              </h2>
              <p className="mt-1 text-[13px] leading-relaxed text-neutral-400">Saved in this browser.</p>
            </div>
            <button
              type="button"
              onClick={toggleSettings}
              aria-label="Close settings"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-neutral-400 transition-colors duration-150 hover:text-neutral-100 ${FOCUS_RING}`}
              style={{ background: SURFACE_WELL, boxShadow: SHADOW_WELL }}
            >
              <X className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>

          <CutLine />

          {/* Scrollable content: a thin well-coloured scrollbar (§6 ScrollArea) */}
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.12)_transparent]">
            {/* Background */}
            <section aria-labelledby="ps-background">
              <div id="ps-background">
                <SectionHeader title="Background" />
              </div>
              <div
                role="radiogroup"
                aria-labelledby="ps-background"
                className="grid grid-cols-3 gap-1 rounded-xl p-1"
                style={{ background: SURFACE_WELL, boxShadow: SHADOW_WELL }}
              >
                {backgrounds.map((background) => {
                  const selected = settings.backgroundMode === background.value;
                  return (
                    <button
                      key={background.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-state={selected ? "checked" : "unchecked"}
                      onClick={() => updateSettings({ backgroundMode: background.value })}
                      className={`group relative flex flex-col gap-2 rounded-lg p-1.5 text-left transition-colors duration-150 ${FOCUS_RING}`}
                    >
                      {selected && (
                        <motion.span
                          layoutId="ps-background-segment"
                          aria-hidden
                          className="absolute inset-0 rounded-lg border border-white/[0.08] border-t-white/[0.16]"
                          style={{ background: SURFACE_RAISED, boxShadow: SHADOW_RAISED }}
                          transition={reduced ? { duration: 0 } : SPRING_CONTROL}
                        />
                      )}
                      <span
                        aria-hidden
                        className="relative h-8 w-full rounded-md border border-white/[0.06]"
                        style={background.preview}
                      />
                      <span
                        className={`relative px-0.5 pb-0.5 text-xs font-medium transition-colors duration-150 ${
                          selected ? "text-neutral-100" : "text-neutral-500 group-hover:text-neutral-400"
                        }`}
                      >
                        {background.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <CutLine className="my-5" />

            {/* Canvas colour */}
            <section aria-labelledby="ps-colour">
              <div id="ps-colour">
                <SectionHeader
                  title="Canvas colour"
                  meta={`${colourName} · ${canvas.color}`}
                />
              </div>
              <div role="radiogroup" aria-labelledby="ps-colour" className="space-y-3.5">
                {/* Follow the component's own canvas, falling back to your last colour. */}
                <button
                  type="button"
                  role="radio"
                  aria-checked={matching}
                  data-state={matching ? "checked" : "unchecked"}
                  onClick={() => updateSettings({ canvasMode: "auto" })}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-150 ${FOCUS_RING}`}
                  style={{
                    background: matching ? SURFACE_RAISED : SURFACE_WELL,
                    boxShadow: matching ? SHADOW_RAISED : SHADOW_WELL,
                  }}
                >
                  <span aria-hidden className="flex h-6 w-6 shrink-0 overflow-hidden rounded-full border border-white/10">
                    <span className="h-full w-1/2" style={{ background: "#111111" }} />
                    <span className="h-full w-1/2" style={{ background: "#ebebeb" }} />
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-sm font-medium tracking-tight ${matching ? "text-neutral-100" : "text-neutral-400"}`}>Match component</span>
                    <span className="block text-xs text-neutral-500">
                      {canvas.fromComponent ? "This component brings its own canvas" : "Light components get a light canvas"}
                    </span>
                  </span>
                </button>
                {colourGroups.map(({ group, colors }) => (
                  <div key={group}>
                    <div className="mb-2 text-xs text-neutral-500">{group}</div>
                    <div className="flex flex-wrap gap-2.5">
                      {colors.map(({ color, label }) => {
                        const selected = !matching && settings.canvasColor === color;
                        return (
                          <button
                            key={color}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            aria-label={label}
                            title={label}
                            data-state={selected ? "checked" : "unchecked"}
                            onClick={() => updateSettings({ canvasColor: color, canvasMode: "custom" })}
                            className={`flex h-8 w-8 items-center justify-center rounded-full transition-[box-shadow] duration-150 ${FOCUS_RING}`}
                            style={{
                              background: SURFACE_WELL,
                              boxShadow: selected ? `${SHADOW_WELL}, 0 0 0 1px rgba(255,255,255,0.4)` : SHADOW_WELL,
                            }}
                          >
                            <motion.span
                              aria-hidden
                              className="block h-6 w-6 rounded-full border"
                              style={{ backgroundColor: color }}
                              animate={{
                                scale: selected ? 1.08 : 1,
                                borderColor: selected ? "rgba(255,255,255,0.4)" : "rgba(255,255,255,0.08)",
                                boxShadow: selected ? SHADOW_POPOUT.replace("rgba(255,255,255,0.9)", "rgba(255,255,255,0.22)") : "inset 0 1px 0 rgba(255,255,255,0.06)",
                              }}
                              transition={reduced ? { duration: 0 } : SPRING_CONTROL}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <CutLine className="my-5" />

            {/* Canvas aids and preferences: machined switches in a tray */}
            <section aria-labelledby="ps-canvas">
              <div id="ps-canvas">
                <SectionHeader title="Canvas" />
              </div>
              <div className="overflow-hidden rounded-xl border border-white/[0.06]" style={{ background: SURFACE_TRAY }}>
                {toggles.map(({ key, label, description }, i) => (
                  <div key={key}>
                    {i > 0 && <CutLine />}
                    <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                      <div className="min-w-0">
                        <div className="text-sm font-medium tracking-tight text-neutral-100">{label}</div>
                        <div className="text-xs text-neutral-500">{description}</div>
                      </div>
                      <Switch
                        variant="machined"
                        size="sm"
                        checked={Boolean(settings[key])}
                        onCheckedChange={(checked) => updateSettings({ [key]: checked })}
                        className="shrink-0"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <div className="mt-5">
              <Button variant="secondary" size="sm" fullWidth onClick={resetPresentation}>
                Reset presentation
              </Button>
            </div>
          </div>
        </motion.section>
      )}
    </AnimatePresence>
  );
}
