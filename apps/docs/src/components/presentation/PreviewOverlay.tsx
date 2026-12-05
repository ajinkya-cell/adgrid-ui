"use client";

import React, { useEffect, useState, useMemo, Suspense } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import type { RegistryEntry } from "@/registry";

// Lazy-load UI components from package
const UI = {
  VoidButton: React.lazy(() => import("@ui/animated/VoidButton").then(m => ({ default: m.VoidButton }))),
  BrushedTitaniumButton: React.lazy(() => import("@ui/animated/BrushedTitaniumButton").then(m => ({ default: m.BrushedTitaniumButton }))),
  LiquidGoldButton: React.lazy(() => import("@ui/animated/LiquidGoldButton").then(m => ({ default: m.LiquidGoldButton }))),
  GuillocheButton: React.lazy(() => import("@ui/animated/GuillocheButton").then(m => ({ default: m.GuillocheButton }))),
  ButtonAlpha: React.lazy(() => import("@ui/animated/ButtonAlpha").then(m => ({ default: m.ButtonAlpha }))),
  ChromeInput: React.lazy(() => import("@ui/animated/ChromeInput").then(m => ({ default: m.ChromeInput }))),
  ChromeSelect: React.lazy(() => import("@ui/animated/ChromeSelect").then(m => ({ default: m.ChromeSelect }))),
  AnisotropicKnob: React.lazy(() => import("@ui/animated/AnisotropicKnob").then(m => ({ default: m.AnisotropicKnob }))),
  LaserVaultPassword: React.lazy(() => import("@ui/animated/LaserVaultPassword").then(m => ({ default: m.LaserVaultPassword }))),

  LivingText: React.lazy(() => import("@ui/animated/LivingText").then(m => ({ default: m.LivingText }))),
  SpotlightText: React.lazy(() => import("@ui/animated/spotlight-text").then(m => ({ default: m.SpotlightText }))),
  TextShuffle: React.lazy(() => import("@ui/animated/text-shuffle").then(m => ({ default: m.TextShuffle }))),
  TurntableCardDemo: React.lazy(() => import("@ui/animated/turntable-card").then(m => ({ default: m.TurntableCardDemo }))),
  SplitFlapBoardDemo: React.lazy(() => import("@ui/animated/split-flap-board").then(m => ({ default: m.SplitFlapBoardDemo }))),
  DjControllerDemo: React.lazy(() => import("@ui/animated/dj-controller").then(m => ({ default: m.DjControllerDemo }))),
  SketchTabletDemo: React.lazy(() => import("@ui/animated/sketch-tablet").then(m => ({ default: m.SketchTabletDemo }))),
  Paper: React.lazy(() => import("@ui/animated/paper-kit").then(m => ({ default: m.Paper }))),
  PaperTape: React.lazy(() => import("@ui/animated/paper-kit").then(m => ({ default: m.Tape }))),
  PaperSticker: React.lazy(() => import("@ui/animated/paper-kit").then(m => ({ default: m.Sticker }))),
  PaperPencilRule: React.lazy(() => import("@ui/animated/paper-kit").then(m => ({ default: m.PencilRule }))),
  PaperTornEdge: React.lazy(() => import("@ui/animated/paper-kit").then(m => ({ default: m.TornEdge }))),
  PaperHighlight: React.lazy(() => import("@ui/animated/paper-kit").then(m => ({ default: m.Highlight }))),
  TicketPrinterDemo: React.lazy(() => import("@ui/animated/ticket-printer").then(m => ({ default: m.TicketPrinterDemo }))),
  NowPlayingCard: React.lazy(() => import("@ui/animated/NowPlayingCard").then(m => ({ default: m.NowPlayingCard }))),
  SimpleCard: React.lazy(() => import("@ui/animated/SimpleCard").then(m => ({ default: m.SimpleCard }))),
  Marquee: React.lazy(() => import("@ui/animated/Marquee").then(m => ({ default: m.Marquee }))),
  DashedMarquee: React.lazy(() => import("@ui/animated/Marquee").then(m => ({ default: m.Marquee }))),
  Marquee2: React.lazy(() => import("@ui/animated/Marquee2")),
  Accordion: React.lazy(() => import("@ui/animated/Accordion").then(m => ({ default: m.Accordion }))),
  BevelAccordion: React.lazy(() => import("@ui/animated/Accordion").then(m => ({ default: m.Accordion }))),
  StickerCard: React.lazy(() => import("@ui/animated/StickerCard")),
  Datepicker: React.lazy(() => import("@ui/animated/Datepicker")),
  NavBar1: React.lazy(() => import("@ui/animated/NavBar1")),
  CoverflowCarousel: React.lazy(() => import("@ui/animated/coverflow/CoverflowCarousel").then(m => ({ default: m.CoverflowCarousel }))),
  PixelMeltBackground: React.lazy(() => import("@ui/backgrounds/PixelMelt").then(m => ({ default: m.PixelMeltBackground }))),
  BreathingGrid: React.lazy(() => import("@ui/backgrounds/BreathingGrid").then(m => ({ default: m.BreathingGrid }))),
  FloatingEmbers: React.lazy(() => import("@ui/backgrounds/FloatingEmbers").then(m => ({ default: m.FloatingEmbers }))),
  HorizonGlow: React.lazy(() => import("@ui/backgrounds/HorizonGlow").then(m => ({ default: m.HorizonGlow }))),
  SpotlightGrid: React.lazy(() => import("@ui/backgrounds/SpotlightGrid").then(m => ({ default: m.SpotlightGrid }))),
  LuminaWave: React.lazy(() => import("@ui/backgrounds/LuminaWave").then(m => ({ default: m.LuminaWave }))),
  AsciiField: React.lazy(() => import("@ui/backgrounds/AsciiField").then(m => ({ default: m.AsciiField }))),
  TopographicMap: React.lazy(() => import("@ui/backgrounds/TopographicMap").then(m => ({ default: m.TopographicMap }))),
  HandDrawnHatching: React.lazy(() => import("@ui/backgrounds/HandDrawnHatching").then(m => ({ default: m.HandDrawnHatching }))),
  MatrixRain: React.lazy(() => import("@ui/backgrounds/MatrixRain").then(m => ({ default: m.MatrixRain }))),
  FlickeringGrid: React.lazy(() => import("@ui/animated/FlickeringGrid").then(m => ({ default: m.FlickeringGrid }))),
  FlickeringGridPlayground: React.lazy(() => import("@ui/animated/FlickeringGridPlayground").then(m => ({ default: m.FlickeringGridPlayground }))),
  ScrollProgress: React.lazy(() => import("@ui/animated/scrollprogress/ScrollProgress")),
  DotPattern: React.lazy(() => import("@ui/animated/DotPattern").then(m => ({ default: m.DotPattern }))),
  DotPatternPlayground: React.lazy(() => import("@ui/animated/DotPatternPlayground").then(m => ({ default: m.DotPatternPlayground }))),
};

const imageOne = "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&q=80";

export function MiniPreviewRenderer({ slug }: { slug: string }) {
  switch (slug) {
    // ── Buttons ──────────────────────────────────────────────────────────
    case "void-button":
      return (
        <div className="flex h-full w-full items-center justify-center p-4">
          <Suspense fallback={null}>
            <UI.VoidButton variant="ambient">Void</UI.VoidButton>
          </Suspense>
        </div>
      );
    case "brushed-titanium-button":
      return (
        <div className="flex h-full w-full items-center justify-center p-4">
          <Suspense fallback={null}>
            <UI.BrushedTitaniumButton>Titanium</UI.BrushedTitaniumButton>
          </Suspense>
        </div>
      );
    case "liquid-gold-button":
      return (
        <div className="flex h-full w-full items-center justify-center p-4">
          <Suspense fallback={null}>
            <UI.LiquidGoldButton>Gold</UI.LiquidGoldButton>
          </Suspense>
        </div>
      );
    case "guilloche-button":
      return (
        <div className="flex h-full w-full items-center justify-center p-4">
          <Suspense fallback={null}>
            <UI.GuillocheButton>Dial</UI.GuillocheButton>
          </Suspense>
        </div>
      );
    case "button-alpha":
      return (
        <div className="flex h-full w-full items-center justify-center p-4">
          <Suspense fallback={null}>
            <UI.ButtonAlpha>Activate</UI.ButtonAlpha>
          </Suspense>
        </div>
      );


    // ── Primitives & Forms ───────────────────────────────────────────────
    case "chrome-input":
      return (
        <div className="flex h-full w-full flex-col justify-center p-6 gap-2">
          <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Obsidian Field</span>
          <Suspense fallback={null}>
            <UI.ChromeInput placeholder="Enter passcode..." />
          </Suspense>
        </div>
      );
    case "chrome-select":
      return (
        <div className="flex h-full w-full flex-col justify-center p-6 gap-2">
          <span className="text-[10px] font-mono text-white/40 uppercase tracking-wider">Select Mode</span>
          <Suspense fallback={null}>
            <UI.ChromeSelect defaultValue="production" options={[{ value: "production", label: "Production" }, { value: "development", label: "Development" }]} />
          </Suspense>
        </div>
      );

    case "anisotropic-knob":
      return (
        <div className="flex h-full w-full items-center justify-center p-4">
          <Suspense fallback={null}>
            <UI.AnisotropicKnob size={100} label="Gain" />
          </Suspense>
        </div>
      );

    // ── Widgets ──────────────────────────────────────────────────────────

    case "laser-vault-password":
      return (
        <div className="flex h-full w-full items-center justify-center p-2 scale-70 origin-center">
          <Suspense fallback={null}>
            <UI.LaserVaultPassword />
          </Suspense>
        </div>
      );
    case "now-playing-card":
      return (
        <div className="flex h-full w-full items-center justify-center p-2 scale-85">
          <Suspense fallback={null}>
            <UI.NowPlayingCard song={{ isPlaying: true, title: "Main Chala Jaunga", artist: "Fiddlecraft", album: "Hawai Jahaaz", image: "https://is1-ssl.mzstatic.com/image/thumb/Music125/v4/41/c7/65/41c765a0-5a1e-3e35-9c22-5d664da2b95e/cover.jpg/600x600bb.jpg", songUrl: "https://open.spotify.com", playedAt: null }} />
          </Suspense>
        </div>
      );
    case "turntable-card":
      return (
        <div className="flex h-full w-full items-center justify-center p-4">
          <Suspense fallback={null}>
            <UI.TurntableCardDemo />
          </Suspense>
        </div>
      );
    case "dj-controller":
      return (
        <div className="flex h-full w-full items-center justify-center p-4">
          <Suspense fallback={null}>
            <UI.DjControllerDemo autoPlay={false} />
          </Suspense>
        </div>
      );
    case "paper-board":
      return (
        <div className="flex h-full w-full items-center justify-center gap-4 rounded-2xl bg-[#efe6d6] p-5 text-[#2e2a33]">
          <Suspense fallback={null}>
            <UI.Paper tapeColor="blush" tilt={-3} seed={3} className="h-20 w-16" />
            <UI.Paper surface="lined" marginLine tape="none" tilt={2} seed={8} className="h-20 w-16" />
            <UI.Paper surface="pastel" tint="lavender" dogEar tapeColor="grid" tilt={-1} seed={12} className="h-20 w-16" />
          </Suspense>
        </div>
      );
    case "paper":
      return (
        <div className="flex h-full w-full items-center justify-center rounded-2xl bg-[#efe6d6] p-5 text-[#2e2a33]">
          <Suspense fallback={null}>
            <UI.Paper tapeColor="butter" tilt={-1.5} className="px-5 py-4 text-[22px]">
              <span style={{ fontFamily: "var(--font-caveat, 'Caveat'), cursive" }}>a sheet of paper</span>
            </UI.Paper>
          </Suspense>
        </div>
      );
    case "washi-tape":
      return (
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-2xl bg-[#efe6d6] p-5">
          <Suspense fallback={null}>
            {(["blush", "lavender", "sage", "gingham"] as const).map((c, i) => (
              <span key={c} className="relative block h-[26px] w-[120px]">
                <UI.PaperTape color={c} width={120} rotate={i % 2 ? 2 : -2} className="left-0 top-0" />
              </span>
            ))}
          </Suspense>
        </div>
      );
    case "highlighter":
      return (
        <div className="flex h-full w-full items-center justify-center rounded-2xl bg-[#efe6d6] p-5 text-[24px] font-semibold text-[#2e2a33]">
          <Suspense fallback={null}>
            <span>
              Things I&apos;ve{" "}
              <span className="relative inline-block px-1">
                <UI.PaperHighlight color="lavender" />
                <span className="relative">built</span>
              </span>
            </span>
          </Suspense>
        </div>
      );
    case "sticker":
      return (
        <div className="flex h-full w-full flex-wrap content-center items-center justify-center gap-2.5 rounded-2xl bg-[#d2b48c] p-5">
          <Suspense fallback={null}>
            <UI.PaperSticker tint="blush" tilt={-4}>React</UI.PaperSticker>
            <UI.PaperSticker tint="sky" tilt={3}>Figma</UI.PaperSticker>
            <UI.PaperSticker tint="sage" tilt={-2}>Motion</UI.PaperSticker>
          </Suspense>
        </div>
      );
    case "pencil-rule":
      return (
        <div className="flex h-full w-full flex-col justify-center gap-3 rounded-2xl bg-[#fbf6ec] px-8 py-5 text-[#2e2a33]">
          <Suspense fallback={null}>
            <UI.PaperPencilRule seed={5} />
            <UI.PaperPencilRule seed={6} />
            <UI.PaperPencilRule seed={7} />
          </Suspense>
        </div>
      );
    case "torn-edge":
      return (
        <div className="flex h-full w-full flex-col justify-center overflow-hidden rounded-2xl bg-[#efe6d6]">
          <Suspense fallback={null}>
            <div className="text-[#fbf6ec]"><UI.PaperTornEdge seed={11} flip /></div>
            <div className="h-10 bg-[#fbf6ec]" />
            <div className="text-[#fbf6ec]"><UI.PaperTornEdge seed={18} /></div>
          </Suspense>
        </div>
      );
    case "ink-wash-progress":
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-[#efe6d6]">
          <div
            className="absolute inset-x-0 top-0 h-[10px] w-[62%] opacity-85"
            style={{ background: "linear-gradient(90deg, #eea3b4, #c3aee8 45%, #f2b48a 80%, #a6d0ae)", maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.6), #000 70%, transparent)" }}
          />
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#2e2a33]/50">scroll progress</span>
        </div>
      );
    case "sketch-map":
      return (
        <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-[#efe6d6]">
          <svg width="150" height="96" viewBox="0 0 150 96" fill="none" strokeLinejoin="round" strokeLinecap="round">
            <rect x="2" y="2" width="146" height="92" rx="4" fill="#fbf6ec" stroke="#2e2a33" strokeOpacity="0.25" />
            <path d="M14 30 q8 -14 24 -10 q10 -6 14 6 q-4 12 -14 14 q-6 14 -4 26 q-10 -2 -12 -14 q-10 -6 -8 -22 Z" fill="#e9efe4" stroke="#2e2a33" strokeOpacity="0.45" />
            <path d="M62 22 q14 -8 30 -4 q20 -4 34 6 q8 10 -2 16 q-8 2 -12 10 q-6 -4 -10 2 l-4 14 q-6 -8 -6 -16 q-10 -4 -14 2 q-4 10 -10 22 q-10 -10 -8 -24 q-8 -8 -2 -18 Z" fill="#e9efe4" stroke="#2e2a33" strokeOpacity="0.45" />
            <path d="M98 44 l6 2 l-4 14 q-4 -6 -2 -16 Z" fill="#fbe8d6" stroke="#2e2a33" strokeOpacity="0.85" />
            <path d="M74 60 Q84 34 101 46" stroke="#c2456b" strokeWidth="1.4" strokeDasharray="3 3.5" />
            <path d="M84 41 l6 2 l-6 2 l1.5 -2 Z" fill="#fffdf6" stroke="#c2456b" strokeWidth="1" />
            <path d="M101 46 C100 43 97 41 97 38 A4 4 0 1 1 105 38 C105 41 102 43 101 46 Z" fill="#c2456b" stroke="#2e2a33" strokeWidth="1" />
            <circle cx="74" cy="60" r="3" fill="#f5bfca" stroke="#2e2a33" strokeWidth="1" />
          </svg>
        </div>
      );
    case "shelf-books":
      return (
        <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-[#efe6d6]">
          <div className="flex flex-col">
            <div className="flex items-end gap-[2px] px-2">
              {[["#f2b8a2", 15, 58], ["#1d3557", 18, 62], ["#a6d0ae", 13, 54], ["#7a3b3b", 17, 64], ["#e8c547", 14, 58], ["#c3aee8", 16, 60], ["#2f4a3a", 15, 62]].map(([c, w, h], i) =>
                i === 3 ? (
                  <div key={i} className="relative mb-1 h-[66px] w-[44px] -rotate-3 rounded-r-[2px] border border-black/20 p-1.5 shadow-md" style={{ background: c as string }}>
                    <span className="block h-px w-4 bg-[#f3e3c8]/60" />
                    <span className="mt-2 block text-[7px] font-medium leading-tight text-[#f3e3c8]">Middle&shy;march</span>
                  </div>
                ) : (
                  <div key={i} className="rounded-[1px] border-y border-black/15" style={{ background: `linear-gradient(90deg, rgba(0,0,0,0.18), rgba(255,255,255,0.08) 40%, rgba(0,0,0,0.12)), ${c}`, width: w as number, height: h as number }} />
                ),
              )}
            </div>
            <div className="h-2 rounded-[1px] border border-[#2e2a33] bg-[#d2b48c]" />
          </div>
        </div>
      );
    case "handy-scroll":
      return (
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-[#efe6d6]">
          <svg width="120" height="96" viewBox="0 0 120 96" fill="none" strokeLinecap="round">
            {Array.from({ length: 14 }, (_, i) => {
              const active = i === 6;
              const sec = i === 1 || i === 9 || i === 12;
              const len = active ? 30 : sec ? 16 : 8;
              return <path key={i} d={`M${112 - len} ${8 + i * 6} L112 ${8 + i * 6 + (i % 3) * 0.4 - 0.4}`} stroke={active ? "#c2456b" : "#2e2a33"} strokeWidth={active ? 2.2 : sec ? 1.6 : 1.1} opacity={active ? 1 : sec ? 0.55 : 0.25} />;
            })}
            <rect x="12" y="35" width="62" height="20" rx="4" fill="#fffdf6" stroke="#2e2a33" strokeWidth="1.3" transform="rotate(-2 43 45)" />
            <text x="43" y="49.5" textAnchor="middle" fontSize="14" fill="#2e2a33" style={{ fontFamily: "'Caveat', cursive" }} transform="rotate(-2 43 45)">Notebook</text>
          </svg>
        </div>
      );
    case "sketch-tablet":
      return (
        <div className="flex h-full w-full items-center justify-center p-4">
          <Suspense fallback={null}>
            <UI.SketchTabletDemo />
          </Suspense>
        </div>
      );
    case "ticket-printer":
      return (
        <div className="flex h-full w-full items-start justify-center p-4">
          <Suspense fallback={null}>
            <UI.TicketPrinterDemo simulate={false} />
          </Suspense>
        </div>
      );
    case "split-flap-board":
      return (
        <div className="flex h-full w-full items-center justify-center p-4">
          <Suspense fallback={null}>
            <UI.SplitFlapBoardDemo />
          </Suspense>
        </div>
      );
    case "simple-card":
      return (
        <div className="flex h-full w-full items-center justify-center p-2 scale-80">
          <Suspense fallback={null}>
            <UI.SimpleCard imageUrl={imageOne} title="NIGHTPASS" description="St. Moritz / Alps" />
          </Suspense>
        </div>
      );
    case "marquee":
    case "dashed-marquee": {
      const dummyMiniItems = [
        { id: 1, title: "Database Sync", description: "Cloud sync", icon: null },
        { id: 2, title: "Auth Gate", description: "OAuth security", icon: null },
        { id: 3, title: "Payment Loop", description: "Stripe route", icon: null },
      ];
      return (
        <div className="flex h-full w-full items-center justify-center p-2 scale-75 overflow-hidden">
          <Suspense fallback={null}>
            <UI.Marquee
              items={dummyMiniItems}
              speed={15}
              blurCorners={false}
            />
          </Suspense>
        </div>
      );
    }
    case "accordion":
    case "bevel-accordion": {
      const dummyMiniAccordionItems = [
        { id: "1", title: "General", description: "Settings defaults", content: "Short settings configuration content example." },
        { id: "2", title: "Database", description: "Replication engine", content: "Short database sync content example." }
      ];
      return (
        <div className="flex h-full w-full items-center justify-center p-4 scale-65 overflow-hidden">
          <Suspense fallback={null}>
            <UI.Accordion
              items={dummyMiniAccordionItems}
            />
          </Suspense>
        </div>
      );
    }
    case "marquee-2": {
      return (
        <div className="flex h-full w-full items-center justify-center p-4 scale-40 origin-center overflow-hidden">
          <Suspense fallback={null}>
            <UI.Marquee2 />
          </Suspense>
        </div>
      );
    }
    case "sticker-card": {
      return (
        <div className="flex h-full w-full items-center justify-center p-4 scale-40 origin-center overflow-hidden">
          <Suspense fallback={null}>
            <UI.StickerCard />
          </Suspense>
        </div>
      );
    }
    case "datepicker": {
      return (
        <div className="flex h-full w-full items-center justify-center p-4 scale-45 origin-center overflow-hidden">
          <Suspense fallback={null}>
            <UI.Datepicker />
          </Suspense>
        </div>
      );
    }
    case "navbar-1": {
      return (
        <div className="flex h-full w-full items-center justify-center p-4 scale-30 origin-center overflow-hidden">
          <Suspense fallback={null}>
            <UI.NavBar1 />
          </Suspense>
        </div>
      );
    }



    // ── Animated ─────────────────────────────────────────────────────────
    case "living-text":
      return (
        <div className="flex h-full w-full items-center justify-center">
          <Suspense fallback={null}>
            <UI.LivingText text="LIVING" radius={100} strength={25} mode="all" liquify={true} />
          </Suspense>
        </div>
      );
    case "spotlight-text":
      return (
        <div className="flex h-full w-full items-center justify-center p-4">
          <Suspense fallback={null}>
            <UI.SpotlightText text="Antimetal" colorMode="default" fontSize="2.5rem" />
          </Suspense>
        </div>
      );
    case "text-shuffle":
      return (
        <div className="flex h-full w-full items-center justify-center">
          <Suspense fallback={null}>
            <UI.TextShuffle words={["VOID", "UI"]} fontSize="2.5rem" uppercase loop />
          </Suspense>
        </div>
      );

    // ── Backgrounds (render inside the card absolute) ────────────────────
    case "ascii-field":
      return (
        <div className="absolute inset-0 z-0 overflow-hidden rounded-2xl pointer-events-none">
          <Suspense fallback={null}>
            <UI.AsciiField />
          </Suspense>
        </div>
      );
    case "topographic-map":
      return (
        <div className="absolute inset-0 z-0 overflow-hidden rounded-2xl pointer-events-none">
          <Suspense fallback={null}>
            <UI.TopographicMap />
          </Suspense>
        </div>
      );
    case "hand-drawn-hatching":
      return (
        <div className="absolute inset-0 z-0 overflow-hidden rounded-2xl pointer-events-none">
          <Suspense fallback={null}>
            <UI.HandDrawnHatching />
          </Suspense>
        </div>
      );
    case "pixel-melt":
      return (
        <div className="absolute inset-0 z-0 overflow-hidden rounded-2xl pointer-events-none">
          <Suspense fallback={null}>
            <UI.PixelMeltBackground />
          </Suspense>
        </div>
      );
    case "breathing-grid":
      return (
        <div className="absolute inset-0 z-0 overflow-hidden rounded-2xl pointer-events-none">
          <Suspense fallback={null}>
            <UI.BreathingGrid />
          </Suspense>
        </div>
      );
    case "floating-embers":
      return (
        <div className="absolute inset-0 z-0 overflow-hidden rounded-2xl pointer-events-none">
          <Suspense fallback={null}>
            <UI.FloatingEmbers />
          </Suspense>
        </div>
      );
    case "horizon-glow":
      return (
        <div className="absolute inset-0 z-0 overflow-hidden rounded-2xl pointer-events-none">
          <Suspense fallback={null}>
            <UI.HorizonGlow className="min-h-0" />
          </Suspense>
        </div>
      );
    case "spotlight-grid":
      return (
        <div className="absolute inset-0 z-0 overflow-hidden rounded-2xl pointer-events-none">
          <Suspense fallback={null}>
            <UI.SpotlightGrid />
          </Suspense>
        </div>
      );
    case "lumina-wave":
      return (
        <div className="absolute inset-0 z-0 overflow-hidden rounded-2xl pointer-events-none">
          <Suspense fallback={null}>
            <UI.LuminaWave />
          </Suspense>
        </div>
      );
    case "matrix-rain":
      return (
        <div className="absolute inset-0 z-0 overflow-hidden rounded-2xl pointer-events-none">
          <Suspense fallback={null}>
            <UI.MatrixRain fontSize={10} density={1.2} />
          </Suspense>
        </div>
      );

    case "flickering-grid":
      return (
        <div className="relative h-full w-full overflow-hidden flex items-center justify-center p-2">
          <Suspense fallback={null}>
            <UI.FlickeringGrid className="absolute inset-0 z-0" squareSize={3} gridGap={4} color="#a78bfa" maxOpacity={0.25} />
          </Suspense>
          <span className="relative z-10 font-mono text-[9px] text-[#a78bfa] uppercase tracking-[0.2em] font-bold">GRID</span>
        </div>
      );
    case "flickering-grid-playground":
      return (
        <div className="relative h-full w-full overflow-hidden flex flex-col justify-between p-3 bg-[#0a0a0c]">
          <Suspense fallback={null}>
            <UI.FlickeringGrid className="absolute inset-0 z-0 opacity-70" squareSize={2} gridGap={3} color="#06b6d4" maxOpacity={0.2} />
          </Suspense>
          <div className="relative z-10 w-full p-2 border border-white/5 bg-black/80 rounded-lg flex flex-col gap-1 mt-auto">
            <div className="w-full h-1 bg-white/20 rounded-full" />
            <div className="w-2/3 h-1 bg-white/10 rounded-full" />
            <div className="w-1/2 h-1 bg-white/5 rounded-full" />
          </div>
        </div>
      );
    case "dot-pattern":
      return (
        <div className="relative h-full w-full overflow-hidden flex items-center justify-center p-2 bg-[#050505]">
          <Suspense fallback={null}>
            <UI.DotPattern className="absolute inset-0 opacity-25" width={10} height={10} cr={1} color="#a78bfa" />
          </Suspense>
          <span className="relative z-10 font-mono text-[9px] text-[#a78bfa] uppercase tracking-[0.2em] font-bold">DOTS</span>
        </div>
      );
    case "dot-pattern-playground":
      return (
        <div className="relative h-full w-full overflow-hidden flex flex-col justify-between p-3 bg-[#0a0a0c]">
          <Suspense fallback={null}>
            <UI.DotPattern className="absolute inset-0 opacity-20" width={8} height={8} cr={1} color="#06b6d4" />
          </Suspense>
          <div className="relative z-10 w-full p-2 border border-white/5 bg-black/80 rounded-lg flex flex-col gap-1 mt-auto">
            <div className="w-full h-1 bg-white/20 rounded-full" />
            <div className="w-2/3 h-1 bg-white/10 rounded-full" />
          </div>
        </div>
      );

    // ── Fallback placeholder with nice tech details ──────────────────────
    default:
      return (
        <div className="flex h-full w-full flex-col justify-center p-6 text-left border border-white/5 bg-[#0f0f0f]/40 backdrop-blur-md rounded-2xl">
          <div className="font-mono text-[9px] uppercase tracking-widest text-[#a78bfa]/70 mb-2">Interactive Preview</div>
          <div className="font-sans text-sm font-semibold text-white/90 mb-1">{slug.replace(/-/g, " ").toUpperCase()}</div>
          <p className="font-sans text-xs text-white/40 leading-normal line-clamp-3">
            Click to enter presentation mode and inspect the full-screen implementation of this custom reactive UI component.
          </p>
        </div>
      );
  }
}

interface PreviewOverlayProps {
  isVisible: boolean;
  entry: RegistryEntry | null;
  anchorRect: DOMRect | null;
}

class MiniPreviewErrorBoundary extends React.Component<{ slug: string; children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: Error) {
    console.warn(`Mini preview failed for ${this.props.slug}:`, error);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center p-4 text-[11px] font-mono text-white/40">
          Preview unavailable
        </div>
      );
    }
    return this.props.children;
  }
}

export function PreviewOverlay({ isVisible, entry, anchorRect }: PreviewOverlayProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const coords = useMemo(() => {
    if (!anchorRect || typeof window === "undefined") return { top: 0, left: 0 };
    const overlayHeight = 220;
    const topOffset = anchorRect.top + anchorRect.height / 2 - overlayHeight / 2;
    // Prevent clipping above or below screen boundaries
    const top = Math.max(16, Math.min(window.innerHeight - overlayHeight - 16, topOffset));
    const left = anchorRect.right + 16;
    return { top, left };
  }, [anchorRect]);

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {isVisible && entry && (
        <motion.div
          key={entry.slug}
          style={{
            position: "fixed",
            top: coords.top,
            left: coords.left,
            width: 340,
            height: 220,
            zIndex: 99999,
          }}
          initial={{ opacity: 0, scale: 0.95, x: 10 }}
          animate={{ opacity: 1, scale: 1, x: 0 }}
          exit={{ opacity: 0, scale: 0.95, x: 10 }}
          transition={{
            duration: 0.18,
            ease: [0.4, 0, 0.2, 1],
          }}
          className="pointer-events-none overflow-hidden rounded-2xl border border-white/10 bg-[#0a0a0a]/95 p-1 shadow-[0_20px_60px_rgba(0,0,0,0.65),inset_0_1.5px_0_rgba(255,255,255,0.08)] backdrop-blur-xl"
        >
          {/* Subtle tech border overlay */}
          <div className="absolute inset-0 border border-violet-500/5 rounded-2xl pointer-events-none z-30" />
          
          <div className="relative h-full w-full overflow-hidden rounded-xl bg-black/40">
            <MiniPreviewErrorBoundary slug={entry.slug}>
              <MiniPreviewRenderer slug={entry.slug} />
            </MiniPreviewErrorBoundary>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
