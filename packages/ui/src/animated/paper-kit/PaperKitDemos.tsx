"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  InkWashProgress,
  Highlight,
  Paper,
  PencilRule,
  Sticker,
  Tape,
  TornEdge,
  type Pastel,
  type PaperProps,
  type TapeColor,
} from "./PaperKit";
import { HandyScroll } from "./HandyScroll";
import { ShelfBooks, type ShelfBook } from "./ShelfBooks";
import { SketchMap, type MapPlace, type MapRoute, type SketchMapProps } from "./SketchMap";

/* Shared bits for the demos: a cream desk to lay the paper on, and a handwriting face. */

const HAND: CSSProperties = { fontFamily: "var(--font-caveat, 'Caveat'), 'Reenie Beanie', cursive" };
const DESK_GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.7' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.35  0 0 0 0 0.27  0 0 0 0 0.18  0 0 0 0.12 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

function Desk({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`relative rounded-2xl p-8 text-[color:var(--color-pc-ink,#2e2a33)] sm:p-12 ${className}`}
      style={{ backgroundColor: "var(--color-pc-desk, #efe6d6)", backgroundImage: DESK_GRAIN }}
    >
      {children}
    </div>
  );
}

const Hand = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
  <span className={className} style={HAND}>
    {children}
  </span>
);

/* Small labels: Inter in sentence case (first letter capitalised). */
const SANS: CSSProperties = { fontFamily: "var(--font-inter, 'Inter'), ui-sans-serif, system-ui, sans-serif" };
const cap = (t: string) => t.replace(/[a-z]/i, (c) => c.toUpperCase());
const Mono = ({ children }: { children: ReactNode }) => (
  <span className="text-[13px] font-medium opacity-60" style={SANS}>
    {typeof children === "string" ? cap(children) : children}
  </span>
);

/** A word with a highlighter swipe under it. */
function Marked({ children, color, seed, className = "inline-block px-1" }: { children: ReactNode; color: Pastel; seed?: number; className?: string }) {
  return (
    <span className={`relative ${className}`}>
      <Highlight color={color} seed={seed} />
      <span className="relative">{children}</span>
    </span>
  );
}

/* ───────────── Paper: one sheet, driven by the props tweaker ───────────── */

export function PaperDemo(props: Omit<PaperProps, "children">) {
  const { surface = "paper", holes, marginLine } = props;
  const notebook = surface === "lined";
  const pad = holes || marginLine ? "pl-14 pr-7" : "px-7";

  return (
    <Desk className="flex w-full max-w-[520px] items-center justify-center py-14">
      <Paper {...props} className={`w-full max-w-[340px] ${pad} ${notebook ? "py-8 leading-8" : "py-7"}`}>
        <Mono>Dec 05 · note to self</Mono>
        <h3 className={`text-[34px] leading-none ${notebook ? "mt-0" : "mt-2"}`} style={HAND}>
          Things to make
        </h3>
        <ul className={`text-[15px] ${notebook ? "" : "mt-3 space-y-1.5"}`}>
          <li>☐ a card that looks pinned up by hand</li>
          <li>☑ washi tape in ten patterns</li>
          <li>☐ a sketchbook for the website</li>
        </ul>
        <Hand className="mt-3 block text-right text-[22px] opacity-75">— soon!</Hand>
      </Paper>
    </Desk>
  );
}

/* ───────────── Paper Board: every card type, pinned up together ───────────── */

export function PaperBoardDemo() {
  return (
    <Desk className="w-full max-w-[1040px]">
      <div className="grid grid-cols-1 gap-x-8 gap-y-12 pt-4 sm:grid-cols-2 lg:grid-cols-4">
        <Paper seed={3} tilt={-1.2} hoverStraighten className="p-6">
          <Mono>01 · paper</Mono>
          <Hand className="mt-2 block text-[28px] leading-none">A plain sheet</Hand>
          <p className="mt-2 text-[13px] leading-relaxed opacity-75">Pencil border, masking tape, a soft drop shadow.</p>
        </Paper>

        <Paper tape="corners" tapeColor="blush" tilt={1} seed={9} hoverStraighten className="p-6">
          <Mono>02 · corners</Mono>
          <Hand className="mt-2 block text-[28px] leading-none">Taped twice</Hand>
          <p className="mt-2 text-[13px] leading-relaxed opacity-75">Blush stripes. Straightens when you hover it.</p>
        </Paper>

        <Paper surface="lined" marginLine holes tapeColor="butter" tilt={-0.6} seed={14} hoverStraighten className="py-4 pl-14 pr-5 leading-8">
          <Mono>03 · lined</Mono>
          <p className="text-[14px]">margin line, binder holes, and text that sits on the lines.</p>
        </Paper>

        <Paper surface="pastel" tint="lavender" dogEar tapeColor="grid" shadow="lifted" tilt={1.4} seed={21} hoverStraighten className="p-6">
          <Mono>04 · pastel</Mono>
          <Hand className="mt-2 block text-[28px] leading-none">Dog-eared</Hand>
          <p className="mt-2 text-[13px] leading-relaxed opacity-75">The shadow follows the folded corner.</p>
        </Paper>

        <Paper surface="graph" clip tape="top-right" tapeColor="sage" tilt={0.8} seed={30} hoverStraighten className="p-6 pt-8">
          <Mono>05 · graph</Mono>
          <Hand className="mt-2 block text-[28px] leading-none">Clipped</Hand>
          <p className="mt-2 text-[13px] leading-relaxed opacity-75">A paperclip and one corner of tape.</p>
        </Paper>

        <Paper surface="kraft" tape="all-corners" tapeColor="gingham" tilt={-1.4} seed={41} hoverStraighten className="p-6">
          <Mono>06 · kraft</Mono>
          <Hand className="mt-2 block text-[28px] leading-none">Envelope paper</Hand>
          <p className="mt-2 text-[13px] leading-relaxed opacity-80">Gingham tape on all four corners.</p>
        </Paper>

        <Paper surface="cream" border="rough-single" tape="none" shadow="flat" tilt={2} seed={52} hoverStraighten className="p-5">
          <Hand className="block text-[26px] leading-tight">call mum ♡</Hand>
          <Hand className="block text-[22px] leading-tight opacity-70">buy more tape</Hand>
          <div className="mt-2">
            <Mono>07 · sticky</Mono>
          </div>
        </Paper>

        <Paper surface="hatch" border="stitched" tape="none" shadow="flat" seed={60} className="p-6">
          <Mono>08 · well</Mono>
          <pre className="mt-2 overflow-hidden font-mono text-[11.5px] leading-relaxed opacity-80">{`<Paper
  surface="hatch"
  border="stitched"
/>`}</pre>
        </Paper>
      </div>
    </Desk>
  );
}

/* ───────────── Washi tape ───────────── */

const ALL_TAPES: TapeColor[] = ["blush", "lavender", "sage", "butter", "peach", "sky", "plain", "kraft", "gingham", "grid"];

export function WashiTapeDemo({ color = "peach", width = 96, rotate = -4 }: { color?: TapeColor; width?: number; rotate?: number }) {
  return (
    <Desk className="flex w-full max-w-[720px] flex-col items-center gap-12 sm:flex-row sm:items-center sm:justify-center">
      {/* a taped-down photo */}
      <div className="relative shrink-0 rotate-[-2deg] bg-[#fffdf8] p-3 pb-10 shadow-[0_1px_1px_rgba(0,0,0,0.12),0_14px_20px_-6px_rgba(60,40,20,0.3)]">
        <div
          className="relative h-[170px] w-[200px] overflow-hidden"
          style={{ background: "linear-gradient(180deg, #f8cfae 0%, #f5bfca 45%, #d8cbf0 70%, #c9e0f2 100%)" }}
        >
          <span className="absolute left-1/2 top-[38%] h-14 w-14 -translate-x-1/2 rounded-full bg-[#fff3d6] opacity-90" />
          <span className="absolute inset-x-0 bottom-0 h-[34%] bg-[#a6c4b0]" style={{ clipPath: "polygon(0 40%, 30% 10%, 55% 45%, 80% 0, 100% 30%, 100% 100%, 0 100%)" }} />
        </div>
        <Hand className="absolute bottom-2 left-0 right-0 text-center text-[20px]">summer, 2026</Hand>
        <Tape color={color} width={width} rotate={rotate} className="-top-3 left-1/2" style={{ marginLeft: -width / 2 }} />
      </div>

      {/* a strip of every pattern */}
      <div className="flex flex-col gap-3.5">
        {ALL_TAPES.map((c, i) => (
          <div key={c} className="flex items-center gap-3">
            <span className="relative block h-[26px] w-[110px]">
              <Tape color={c} width={110} rotate={(i % 2 ? 1 : -1) * 1.5} className="left-0 top-0" />
            </span>
            <span className={`text-[12px] ${c === color ? "font-semibold opacity-100" : "font-medium opacity-60"}`} style={SANS}>{cap(c)}</span>
          </div>
        ))}
      </div>
    </Desk>
  );
}

/* ───────────── Highlighter ───────────── */

export function HighlighterDemo({ color = "lavender", seed = 3 }: { color?: Pastel; seed?: number }) {
  return (
    <Desk className="w-full max-w-[600px]">
      {/* keyed so changing a prop draws the swipes in again */}
      <Paper key={`${color}-${seed}`} tapeColor="blush" seed={seed + 4} className="px-8 py-9">
        <Mono>about me</Mono>
        <h2 className="mt-2 text-[38px] font-semibold leading-tight tracking-tight">
          Things I&apos;ve <Marked color={color} seed={seed}>built</Marked>
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed opacity-80">
          Small tools that feel <Marked color={color} seed={seed + 1} className="inline">made by hand</Marked>, a sketchbook of interfaces, and a few
          experiments with <Marked color={color} seed={seed + 2} className="inline">paper and ink</Marked> on the web.
        </p>
      </Paper>
    </Desk>
  );
}

/* ───────────── Sticker ───────────── */

const STICKERS: { label: string; tint: Pastel; tilt: number }[] = [
  { label: "React", tint: "sky", tilt: -4 },
  { label: "Figma", tint: "blush", tilt: 3 },
  { label: "Motion", tint: "lavender", tilt: -2 },
  { label: "Tailwind", tint: "sage", tilt: 5 },
  { label: "TypeScript", tint: "butter", tilt: -3 },
  { label: "Illustration", tint: "peach", tilt: 2 },
];

export function StickerDemo({ label = "open to work", tint = "blush", tilt = -3 }: { label?: string; tint?: Pastel | (string & {}); tilt?: number }) {
  return (
    <Desk className="w-full max-w-[560px]">
      <Paper surface="kraft" tape="corners" tapeColor="plain" seed={12} className="px-8 py-10">
        <div className="flex justify-center">
          <Sticker tint={tint} tilt={tilt} className="!px-5 !py-2 !text-[17px]">
            ✦ {label}
          </Sticker>
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-x-3 gap-y-4">
          {STICKERS.map((s) => (
            <Sticker key={s.label} tint={s.tint} tilt={s.tilt}>
              {s.label}
            </Sticker>
          ))}
        </div>
      </Paper>
    </Desk>
  );
}

/* ───────────── Pencil rule ───────────── */

export function PencilRuleDemo({ seed = 5 }: { seed?: number }) {
  return (
    <Desk className="w-full max-w-[520px]">
      <Paper surface="cream" tape="top" tapeColor="sky" seed={seed + 2} className="px-8 py-8">
        <Hand className="block text-[30px] leading-none">Reading list</Hand>
        <PencilRule seed={seed} className="my-4" />
        <p className="text-[14px] opacity-80">The Design of Everyday Things</p>
        <PencilRule seed={seed + 1} className="my-4" />
        <p className="text-[14px] opacity-80">Steal Like an Artist</p>
        <PencilRule seed={seed + 2} className="my-4" />
        <p className="text-[14px] opacity-80">Grid Systems in Graphic Design</p>
      </Paper>
    </Desk>
  );
}

/* ───────────── Torn edge ───────────── */

export function TornEdgeDemo({ seed = 11, color = "#fbf6ec" }: { seed?: number; color?: string }) {
  return (
    <div className="w-full max-w-[680px] overflow-hidden rounded-2xl" style={{ backgroundColor: "var(--color-pc-desk, #efe6d6)", backgroundImage: DESK_GRAIN }}>
      <div className="h-14" />
      <div style={{ color, filter: "drop-shadow(0 -2px 2px rgba(60,40,20,0.08))" }}>
        <TornEdge seed={seed} flip />
      </div>
      <div className="px-10 py-6 text-center text-[color:var(--color-pc-ink,#2e2a33)]" style={{ background: color }}>
        <Mono>a band of paper</Mono>
        <Hand className="mt-1 block text-[34px] leading-none">torn off the pad</Hand>
      </div>
      <div style={{ color, filter: "drop-shadow(0 2px 2px rgba(60,40,20,0.1))" }}>
        <TornEdge seed={seed + 7} />
      </div>
      <div className="h-14" />
    </div>
  );
}

/* ───────────── Ink-wash scroll progress ───────────── */

const ENTRIES = [
  ["Mon", "Sketched the shelf of books. The spines need more colour."],
  ["Tue", "Tried masking tape on everything. Too much. Back to two colours."],
  ["Wed", "Found the right pencil wobble: two lines, different seeds."],
  ["Thu", "Dog-ears now cast their own shadow. Small thing, big difference."],
  ["Fri", "The paper grain finally reads as paper on a dark desk."],
  ["Sat", "Watercolour strip along the top. It bleeds at the edge, as it should."],
  ["Sun", "Rest. Wrote this page by hand first."],
];

export function InkWashProgressDemo() {
  const scroller = useRef<HTMLDivElement>(null);
  return (
    <div className="relative w-full max-w-[560px] overflow-hidden rounded-2xl" style={{ backgroundColor: "var(--color-pc-desk, #efe6d6)", backgroundImage: DESK_GRAIN }}>
      <InkWashProgress container={scroller} />
      <div ref={scroller} className="h-[460px] overflow-y-auto px-8 pb-16 pt-12 [scrollbar-width:none]">
        <p className="mb-6 text-center text-[13px] font-medium text-[color:var(--color-pc-ink,#2e2a33)] opacity-60" style={SANS}>Scroll the page ↓</p>
        <Paper surface="lined" marginLine tape="top" tapeColor="lavender" seed={18} className="py-6 pl-14 pr-6 leading-8">
          <Hand className="block text-[30px] leading-8">A week of paper</Hand>
          {ENTRIES.map(([day, text]) => (
            <p key={day} className="text-[14px]">
              <span className="text-[12px] font-medium opacity-60" style={SANS}>{day} · </span>
              {text}
            </p>
          ))}
          <p className="text-[14px] opacity-0">.</p>
          {ENTRIES.map(([day, text]) => (
            <p key={`b-${day}`} className="text-[14px]">
              <span className="text-[12px] font-medium opacity-60" style={SANS}>{day} · </span>
              {text}
            </p>
          ))}
        </Paper>
      </div>
    </div>
  );
}

/* ───────────── HandyScroll: pencil ruler for page sections ───────────── */

const CHAPTERS: { label: string; title: string; tint: Pastel; body: string }[] = [
  { label: "Hello", title: "Hello, I draw things", tint: "butter", body: "A small studio of one. I make interfaces that feel like they were written on paper first." },
  { label: "Things I've built", title: "Things I've built", tint: "sage", body: "A recipe box that remembers who cooked what. A reading log with a margin for arguments. A calendar made of sticky notes." },
  { label: "Notebook", title: "From the notebook", tint: "lavender", body: "Pencil wobble is two strokes with different seeds. Washi tape looks right at four degrees, never zero." },
  { label: "Kind words", title: "Kind words", tint: "blush", body: "“It feels like someone made it by hand, on purpose.” — a very nice client" },
  { label: "Say hi", title: "Say hi", tint: "peach", body: "Letters, postcards and emails all welcome. I answer the handwritten ones first." },
];

export function HandyScrollDemo({
  ticks = 46,
  gap = 7,
  offset = 0.3,
  idleMs = 1400,
}: {
  ticks?: number;
  gap?: number;
  offset?: number;
  idleMs?: number;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  return (
    <div
      className="relative w-full max-w-[680px] overflow-hidden rounded-2xl text-[color:var(--color-pc-ink,#2e2a33)]"
      style={{ backgroundColor: "var(--color-pc-desk, #efe6d6)", backgroundImage: DESK_GRAIN }}
    >
      <HandyScroll
        container={scroller}
        ticks={ticks}
        gap={gap}
        offset={offset}
        idleMs={idleMs}
        className="absolute right-5 top-1/2 z-10 -translate-y-1/2"
      />
      <div ref={scroller} className="h-[480px] overflow-y-auto pb-[220px] pl-8 pr-24 pt-10 [scrollbar-width:none] sm:pl-12">
        <p className="mb-8 text-[13px] font-medium opacity-60" style={SANS}>Scroll, or hover a long tick on the right →</p>
        {CHAPTERS.map((c, i) => (
          <section key={c.label} data-handy={c.label} className="mb-16">
            <Paper
              surface={i % 2 ? "cream" : "lined"}
              tape={i % 2 ? "corners" : "top"}
              tapeColor={c.tint}
              tilt={i % 2 ? 0.8 : -0.6}
              seed={30 + i}
              className="px-7 py-7"
            >
              <Mono>0{i + 1}</Mono>
              <h3 className="mt-1 text-[34px] leading-9" style={HAND}>
                <Marked color={c.tint} seed={i + 2}>{c.title}</Marked>
              </h3>
              <p className="mt-3 text-[15px] leading-7 opacity-85">{c.body}</p>
              <p className="mt-2 text-[15px] leading-7 opacity-60">{c.body}</p>
            </Paper>
          </section>
        ))}
      </div>
    </div>
  );
}

/* ───────────── ShelfBooks: 3D books on a kraft plank ───────────── */

type DemoBook = ShelfBook & { genre: "power" | "mindset" | "habits" | "money"; year: number };

// Real editions: trim size and spine thickness in inches, covers from Open Library.
const cover = (slug: string) => `/shelf-books/${slug}.jpg`;
const SHELF: DemoBook[] = [
  { title: "The 48 Laws of Power", author: "Robert Greene", cover: cover("48-laws-of-power"), spine: "#d4532b", ink: "#2b3f7a", size: { w: 6, h: 9.1, d: 1.3 }, genre: "power", year: 1998 },
  { title: "The Laws of Human Nature", author: "Robert Greene", cover: cover("laws-of-human-nature"), spine: "#e0302b", ink: "#f4e4cf", size: { w: 6.4, h: 9.5, d: 1.9 }, hardcover: true, genre: "power", year: 2018 },
  { title: "Can't Hurt Me", author: "David Goggins", cover: cover("cant-hurt-me"), spine: "#1c1a18", ink: "#c9a24a", size: { w: 6.3, h: 9.3, d: 1.2 }, hardcover: true, genre: "mindset", year: 2018 },
  { title: "Never Finished", author: "David Goggins", cover: cover("never-finished"), spine: "#141414", ink: "#f2f2f2", size: { w: 6.3, h: 9.3, d: 1.1 }, hardcover: true, genre: "mindset", year: 2022 },
  { title: "Psycho-Cybernetics", author: "Maxwell Maltz", cover: cover("psycho-cybernetics"), spine: "#f3f0e8", ink: "#d9361e", size: { w: 5.5, h: 8.3, d: 0.9 }, genre: "mindset", year: 1960 },
  { title: "Meditations", author: "Marcus Aurelius", cover: cover("meditations"), spine: "#1b2430", ink: "#c9a466", size: { w: 5.1, h: 7.8, d: 0.6 }, genre: "mindset", year: 180 },
  { title: "Atomic Habits", author: "James Clear", cover: cover("atomic-habits"), spine: "#f4f0e4", ink: "#b8643a", size: { w: 6.3, h: 9.3, d: 1.05 }, hardcover: true, genre: "habits", year: 2018 },
  { title: "Deep Work", author: "Cal Newport", cover: cover("deep-work"), spine: "#f2b630", ink: "#1c1c1c", size: { w: 6.2, h: 9.3, d: 1 }, hardcover: true, genre: "habits", year: 2016 },
  { title: "Man's Search for Meaning", author: "Viktor E. Frankl", cover: cover("mans-search-for-meaning"), spine: "#111111", ink: "#c2aa6c", size: { w: 5.2, h: 7.9, d: 0.45 }, genre: "mindset", year: 1946 },
  { title: "Ego Is the Enemy", author: "Ryan Holiday", cover: cover("ego-is-the-enemy"), spine: "#12385e", ink: "#ffffff", size: { w: 5.8, h: 8.6, d: 0.9 }, hardcover: true, genre: "mindset", year: 2016 },
  { title: "The Psychology of Money", author: "Morgan Housel", cover: cover("psychology-of-money"), spine: "#efece3", ink: "#2a2a2a", size: { w: 5.3, h: 8.5, d: 0.75 }, genre: "money", year: 2020 },
  { title: "Rich Dad Poor Dad", author: "Robert T. Kiyosaki", cover: cover("rich-dad-poor-dad"), spine: "#57287f", ink: "#f4c82c", size: { w: 6, h: 9, d: 0.8 }, genre: "money", year: 1997 },
  { title: "Think and Grow Rich", author: "Napoleon Hill", cover: cover("think-and-grow-rich"), spine: "#f6f0dc", ink: "#1d1d1d", size: { w: 5.5, h: 8.4, d: 0.8 }, genre: "money", year: 1937 },
  { title: "How to Win Friends and Influence People", short: "How to Win Friends", author: "Dale Carnegie", cover: cover("how-to-win-friends"), spine: "#7d1f22", ink: "#f1dfb6", size: { w: 5.3, h: 8.2, d: 0.75 }, genre: "habits", year: 1936 },
  { title: "The Power of Now", author: "Eckhart Tolle", cover: cover("power-of-now"), spine: "#9bdcb0", ink: "#2c6e43", size: { w: 5.3, h: 8, d: 0.7 }, genre: "mindset", year: 1997 },
];

const GENRES = ["all", "power", "mindset", "habits", "money"] as const;

export function ShelfBooksDemo({
  ppi = 30,
  plank = true,
  genre = "all",
}: {
  ppi?: number;
  plank?: boolean;
  genre?: (typeof GENRES)[number];
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [filter, setFilter] = useState<(typeof GENRES)[number]>(genre);
  useEffect(() => setFilter(genre), [genre]);
  const book = picked === null ? null : SHELF[picked];

  return (
    <Desk className="w-full max-w-[780px]">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
        <Mono>the reading shelf</Mono>
        <div className="flex gap-1.5">
          {GENRES.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setFilter(g)}
              className={`rounded-full border-[1.5px] border-[color:var(--color-pc-ink,#2e2a33)] px-3 py-0.5 text-[17px] leading-6 transition-colors ${
                filter === g ? "bg-[color:var(--color-pc-ink,#2e2a33)] text-[#fbf6ec]" : "bg-[#fffdf6]/70 hover:bg-[#fffdf6]"
              }`}
              style={HAND}
            >
              {g}
            </button>
          ))}
        </div>
      </div>
      <ShelfBooks
        books={SHELF}
        ppi={ppi}
        plank={plank}
        dimmed={(_, i) => filter !== "all" && SHELF[i].genre !== filter}
        onPick={setPicked}
      />
      <p className="mt-3 h-8 text-center text-[24px] leading-8" style={HAND}>
        {book ? (
          <>
            {book.title} <span className="opacity-60">· {book.author}, {book.year}</span>
          </>
        ) : (
          <span className="opacity-55">hover a spine to pull a book out</span>
        )}
      </p>
    </Desk>
  );
}

/* ───────────── Sketch Map ───────────── */

const MAP_PLACES: MapPlace[] = [
  { id: "idr", label: "Indore", lon: 75.86, lat: 22.72, kind: "heart", note: "home ♥" },
  { id: "jai", label: "Jaipur", lon: 75.79, lat: 26.91, color: "#d8cbf0", note: "the pink city", labelSide: "left" },
  { id: "goa", label: "Goa", lon: 73.83, lat: 15.49, kind: "dot", color: "#f6e29b", note: "beach days ☀", labelSide: "left" },
  { id: "nyc", label: "New York", lon: -74.01, lat: 40.71, color: "#f5bfca", note: "the big apple ✈" },
  { id: "tok", label: "Tokyo", lon: 139.69, lat: 35.68, kind: "star", color: "#c4dfc9", note: "someday ✿" },
];
const MAP_ROUTES: MapRoute[] = [
  { from: "idr", to: "nyc", plane: true, bend: -0.25 },
  { from: "idr", to: "goa", bend: -0.2 },
  { from: "idr", to: "tok", color: "#4f8a5e" },
];
const MAP_COUNTRIES = { India: "#fbe8d6", "United States of America": "#f5bfca", Japan: "#c4dfc9" };

// Stable references: SketchMap re-projects whenever focus changes identity.
const MAP_VIEWS = {
  world: { focus: undefined, width: 960, height: 520 },
  india: { focus: ["India"], width: 600, height: 640 },
  "africa-to-india": { focus: [[-20, -36], [80, 38]], width: 960, height: 620 },
} satisfies Record<string, { focus: SketchMapProps["focus"]; width: number; height: number }>;

export function SketchMapDemo({
  view = "world",
  projection = "equalEarth",
  graticule = true,
  countryLabels = false,
  hideAntarctica = true,
}: {
  view?: keyof typeof MAP_VIEWS;
  projection?: SketchMapProps["projection"];
  graticule?: boolean;
  countryLabels?: boolean;
  hideAntarctica?: boolean;
}) {
  const [active, setActive] = useState<string | null>(null);
  const v = MAP_VIEWS[view] ?? MAP_VIEWS.world;
  const places = view === "india" ? MAP_PLACES.slice(0, 3) : MAP_PLACES;

  return (
    <Desk className="w-full max-w-[1100px]">
      <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
        <Paper surface="cream" tape="top" className="min-w-0 flex-1 !p-3">
          <SketchMap
            key={view}
            places={places}
            routes={view === "india" ? MAP_ROUTES.filter((r) => r.to === "goa") : MAP_ROUTES}
            countries={MAP_COUNTRIES}
            focus={v.focus}
            projection={projection}
            width={v.width}
            height={v.height}
            graticule={graticule}
            countryLabels={countryLabels}
            hideAntarctica={hideAntarctica}
            activeId={active}
            onPlaceClick={(p) => setActive((a) => (a === p.id ? null : p.id))}
            ariaLabel="Map of places I've been: home in Indore, Jaipur, Goa, New York, and Tokyo someday"
            className={view === "india" ? "mx-auto max-w-[440px]" : undefined}
          />
        </Paper>
        <div className="shrink-0 lg:w-[220px]">
          <Mono>where I've been</Mono>
          <ul className="mt-3 space-y-2" onMouseLeave={() => setActive(null)}>
            {places.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(p.id)}
                  onFocus={() => setActive(p.id)}
                  className={`w-full text-left text-[24px] leading-8 transition-colors ${active === p.id ? "text-[color:var(--color-pc-rose,#c2456b)]" : ""}`}
                  style={HAND}
                >
                  {p.label}
                  <span className="-mt-1 block text-[17px] leading-6 opacity-55">{p.note}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Desk>
  );
}
