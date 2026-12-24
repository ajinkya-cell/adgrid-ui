"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  IconAlertTriangle,
  IconBrandGithubFilled,
  IconBrandX,
  IconCheck,
  IconCompassFilled,
  IconCopyFilled,
  IconCornerDownLeft,
  IconDownloadFilled,
  IconHomeFilled,
  IconLayoutGridFilled,
  IconLayoutSidebarRight,
  IconLayoutSidebarRightFilled,
  IconPaletteFilled,
  IconSearch,
  IconVolume,
  IconVolumeOff,
} from "@tabler/icons-react";
import { cn } from "../lib/utils";
import { rankMatches } from "../primitives/search";

// The second command palette: a wide sheet of smoked glass split in two. The list is on the left,
// every row led by a small app icon; the right side shows the highlighted item large, with its
// facts underneath and the action Enter will run. One highlight slides between rows, and the
// preview settles in behind it. An item with a `doneLabel` (copying, say) keeps the palette open
// and confirms in the action bar.
//
// A native <dialog> gives the focus trap, Escape and focus return. The search field keeps focus
// throughout; the list is driven through aria-activedescendant.

export interface CommandPalette2Item {
  id: string;
  label: string;
  /** Heading the row sits under. Default "Results". */
  group?: string;
  /** Word at the end of the row: "Page", "Link", "Action". */
  type?: string;
  /** Glyph for the app icon, any size. */
  icon?: ReactNode;
  /** Colour of the app icon, any CSS colour. Default graphite. */
  color?: string;
  /** A line under the title in the preview. */
  description?: string;
  /** Replaces the large icon in the preview, e.g. an <img>. It fills the stage. */
  preview?: ReactNode;
  /** Extra rows in the preview, after Type and In. */
  details?: { label: string; value: ReactNode }[];
  /** Extra words the search matches but doesn't show. */
  keywords?: string[];
  /** What Enter does, shown in the action bar. Default "Open". */
  actionLabel?: string;
  /** Keeps the palette open after running and shows this, e.g. "Copied". */
  doneLabel?: string;
  /** Full links open in a new tab; the rest go through `onNavigate`. */
  url?: string;
  /** May be async; `doneLabel` waits for it. */
  onSelect?: () => void | Promise<unknown>;
}

export interface CommandPalette2Props {
  open?: boolean;
  /** Starting state when `open` isn't passed. ⌘K / Ctrl+K then toggles it. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  items?: CommandPalette2Item[];
  placeholder?: string;
  /** Start with the preview side showing. Default true. */
  defaultPreview?: boolean;
  /** Start with the soft tick on moves switched on. Default false. */
  defaultSound?: boolean;
  /** Extra round buttons beside the preview and sound toggles. */
  controls?: ReactNode;
  /** Handles internal urls, e.g. a router push. Defaults to a full page load. */
  onNavigate?: (url: string) => void;
  /** Render in place instead of as a modal. */
  inline?: boolean;
  className?: string;
}

const EXIT_MS = 180;
const DONE_MS = 1600;
const GRAPHITE = "#4a4a4f";

const CSS = `
@keyframes v-cp2-settle{from{opacity:0;transform:scale(0.94);filter:blur(3px)}}
@keyframes v-cp2-text{from{opacity:0;transform:translateY(4px);filter:blur(2px)}}
.v-cp2-settle{animation:v-cp2-settle 250ms cubic-bezier(0.22,1,0.36,1) both}
.v-cp2-text{animation:v-cp2-text 250ms cubic-bezier(0.22,1,0.36,1) both}
.v-cp2-list{
  --top:0px;--bottom:0px;
  mask-image:linear-gradient(180deg,transparent 0,#000 var(--top),#000 calc(100% - var(--bottom)),transparent 100%);
}
@media (prefers-reduced-motion:reduce){
  .v-cp2-settle,.v-cp2-text{animation:none}
}`;

const isLink = (url?: string) => !!url && /^https?:\/\//.test(url);

/** Matches in rank order, gathered under their headings; `ordered` is the order on screen. */
function search(items: CommandPalette2Item[], query: string) {
  const groups = new Map<string, CommandPalette2Item[]>();
  const matches = rankMatches(items, query, (i) => i.label, (i) =>
    [i.label, i.group, i.type, i.description, ...(i.keywords ?? [])].filter(Boolean).join(" ")
  );
  for (const item of matches) {
    const key = item.group ?? "Results";
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return { groups: [...groups], ordered: [...groups.values()].flat() };
}

/** A short, quiet tick. */
function playTick(ctx: AudioContext) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  osc.type = "sine";
  osc.frequency.setValueAtTime(1500, t);
  osc.frequency.exponentialRampToValueAtTime(700, t + 0.03);
  gain.gain.setValueAtTime(0.035, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.05);
}

// ─── Parts ──────────────────────────────────────────────────────────────────

function AppIcon({ item, large }: { item: CommandPalette2Item; large?: boolean }) {
  const color = item.color ?? GRAPHITE;
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center text-white",
        large
          ? "size-[84px] rounded-[22px] [&_svg]:size-10 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.3),inset_0_-1px_0_rgba(0,0,0,0.2),0_16px_28px_-10px_rgba(0,0,0,0.6),0_2px_6px_rgba(0,0,0,0.3)]"
          : "size-[26px] rounded-[7px] [&_svg]:size-[15px] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-1px_0_rgba(0,0,0,0.2),0_1px_2px_rgba(0,0,0,0.4)]"
      )}
      style={{
        backgroundImage: `linear-gradient(180deg, color-mix(in oklab, ${color}, white 16%), color-mix(in oklab, ${color}, black 14%))`,
      }}
    >
      {item.icon ?? <IconCompassFilled />}
    </span>
  );
}

function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-grid h-6 min-w-6 place-items-center rounded-md border border-white/[0.1] bg-white/[0.08] px-1.5 font-sans text-[11px] font-medium leading-none text-neutral-300 [&_svg]:size-3.5">
      {children}
    </kbd>
  );
}

/** The round buttons at the bottom left. */
function RoundToggle({ label, pressed, onToggle, children }: { label: string; pressed: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      // Keep focus in the search field for pointer users.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onToggle}
      className={cn(
        "grid size-10 cursor-pointer place-items-center rounded-full border border-white/[0.1] bg-white/[0.05] outline-none [&_svg]:size-[18px]",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_2px_6px_rgba(0,0,0,0.25)]",
        "transition-[background-color,color,scale] duration-150 hover:bg-white/[0.1] active:scale-95 motion-reduce:active:scale-100",
        "focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-white/40",
        pressed ? "text-neutral-100" : "text-neutral-500"
      )}
    >
      {children}
    </button>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex h-10 items-center justify-between gap-4 border-t border-white/[0.07] text-[13px] last:border-b">
      <dt className="shrink-0 text-neutral-400">{label}</dt>
      <dd className="min-w-0 truncate font-medium text-neutral-100">{children}</dd>
    </div>
  );
}

// ─── Default content ────────────────────────────────────────────────────────

const INSTALL = "npx shadcn@latest add https://www.voidui.in/r/command-palette-2.json";

const defaultItems: CommandPalette2Item[] = [
  { id: "home", label: "Home", group: "Pages", type: "Page", icon: <IconHomeFilled />, color: "#f59331", description: "Back to the start", url: "/" },
  { id: "gallery", label: "Gallery", group: "Pages", type: "Page", icon: <IconLayoutGridFilled />, color: "#ef5570", description: "Every component, playable", url: "/gallery", keywords: ["components"] },
  { id: "start", label: "Getting started", group: "Pages", type: "Page", icon: <IconCompassFilled />, color: "#3d9be9", description: "The idea, and your first component", url: "/getting-started", keywords: ["docs", "guide"] },
  { id: "install", label: "Installation", group: "Pages", type: "Page", icon: <IconDownloadFilled />, color: "#6f7f95", description: "Set up with the shadcn CLI", url: "/installation", keywords: ["cli", "setup"] },
  { id: "theming", label: "Theming", group: "Pages", type: "Page", icon: <IconPaletteFilled />, color: "#e0559f", description: "Tokens, surfaces and type", url: "/theming", keywords: ["colour", "color", "tokens"] },
  { id: "github", label: "GitHub", group: "Elsewhere", type: "Link", icon: <IconBrandGithubFilled />, description: "github.com/ajinkya-cell", actionLabel: "Open link", url: "https://github.com/ajinkya-cell" },
  { id: "x", label: "X (Twitter)", group: "Elsewhere", type: "Link", icon: <IconBrandX />, description: "x.com", actionLabel: "Open link", url: "https://x.com" },
  {
    id: "copy",
    label: "Copy install command",
    group: "Elsewhere",
    type: "Action",
    icon: <IconCopyFilled />,
    color: "#2fb865",
    description: INSTALL,
    keywords: ["clipboard", "npx", "cli"],
    actionLabel: "Copy command",
    doneLabel: "Copied",
    onSelect: () => navigator.clipboard.writeText(INSTALL),
  },
];

// ─── Palette ────────────────────────────────────────────────────────────────

export function CommandPalette2({
  open,
  defaultOpen = false,
  onOpenChange,
  items = defaultItems,
  placeholder = "Search pages, links and actions…",
  defaultPreview = true,
  defaultSound = false,
  controls,
  onNavigate,
  inline = false,
  className,
}: CommandPalette2Props) {
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const controlled = open !== undefined;
  const isOpen = inline || (open ?? ownOpen);

  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState(defaultPreview);
  const [sound, setSound] = useState(defaultSound);
  const [result, setResult] = useState<{ id: string; ok: boolean } | null>(null);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLSpanElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const resultTimer = useRef(0);
  // How the next highlight move behaves: keys scroll to it, searches place it without sliding.
  const nextMove = useRef<"slide" | "scroll" | "place">("place");

  const baseId = useId();
  const listId = `${baseId}-list`;
  const optionId = (id: string) => `${baseId}-option-${id}`;

  const { groups, ordered } = useMemo(() => search(items, query), [items, query]);
  const activeIndex = Math.min(index, ordered.length - 1);
  const active = ordered[activeIndex];
  const activeId = active ? optionId(active.id) : undefined;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!controlled) setOwnOpen(next);
      onOpenChange?.(next);
    },
    [controlled, onOpenChange]
  );

  // ⌘K / Ctrl+K from anywhere. When controlled, the owner binds its own shortcut.
  useEffect(() => {
    if (inline || controlled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!isOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inline, controlled, isOpen, setOpen]);

  // Open: showModal, then flip to "open" a frame later so the entrance transitions. Close: play
  // the exit, then close the element and start fresh. The page is held still meanwhile.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (inline || !dialog || !isOpen) return;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    if (!dialog.open) dialog.showModal();
    inputRef.current?.focus();
    const frame = requestAnimationFrame(() => (dialog.dataset.state = "open"));
    return () => {
      cancelAnimationFrame(frame);
      root.style.overflow = overflow;
      dialog.dataset.state = "closed";
    };
  }, [inline, isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (inline || isOpen || !dialog?.open) return;
    const timer = window.setTimeout(() => {
      dialog.close();
      nextMove.current = "place";
      setQuery("");
      setIndex(0);
      setResult(null);
    }, EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [inline, isOpen]);

  /** Fade the ends of the list only where there is more to scroll to. */
  const updateFade = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const below = list.scrollHeight - list.clientHeight - list.scrollTop;
    list.style.setProperty("--top", `${Math.min(28, Math.max(0, list.scrollTop))}px`);
    list.style.setProperty("--bottom", `${Math.min(28, Math.max(0, below))}px`);
  }, []);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new ResizeObserver(updateFade);
    observer.observe(list);
    return () => observer.disconnect();
  }, [updateFade]);

  // One highlight for the whole list, moved to the active row.
  useEffect(() => {
    const bar = highlightRef.current;
    const row = activeId ? document.getElementById(activeId) : null;
    if (!bar) return;
    bar.style.opacity = row ? "1" : "0";
    if (row && isOpen) {
      const how = nextMove.current;
      nextMove.current = "slide";
      bar.style.transitionDuration = how === "place" ? "0ms" : "";
      bar.style.transform = `translateY(${row.offsetTop}px)`;
      bar.style.height = `${row.offsetHeight}px`;
      if (how === "scroll") {
        // The first row brings its heading into view with it.
        if (activeIndex === 0) listRef.current?.scrollTo({ top: 0 });
        else row.scrollIntoView({ block: "nearest" });
      }
    }
    updateFade();
  }, [activeId, activeIndex, groups, isOpen, updateFade]);

  useEffect(
    () => () => {
      window.clearTimeout(resultTimer.current);
      void audio.current?.close();
    },
    []
  );

  const moveTo = (next: number, how: "slide" | "scroll") => {
    if (!ordered.length) return;
    const wrapped = (next + ordered.length) % ordered.length;
    if (wrapped === activeIndex) return;
    nextMove.current = how;
    setIndex(wrapped);
    setResult(null);
    if (sound) {
      audio.current ??= new AudioContext();
      playTick(audio.current);
    }
  };

  const run = async (item: CommandPalette2Item) => {
    if (item.url) {
      if (isLink(item.url)) window.open(item.url, "_blank", "noopener,noreferrer");
      else if (onNavigate) onNavigate(item.url);
      else window.location.assign(item.url);
    }
    if (!item.doneLabel) {
      void item.onSelect?.();
      if (!inline) setOpen(false);
      return;
    }
    let ok = true;
    try {
      await item.onSelect?.();
    } catch {
      ok = false;
    }
    setResult({ id: item.id, ok });
    window.clearTimeout(resultTimer.current);
    resultTimer.current = window.setTimeout(() => setResult(null), DONE_MS);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    // Enter and arrows belong to the input method while it is composing.
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown") moveTo(activeIndex + 1, "scroll");
    else if (e.key === "ArrowUp") moveTo(activeIndex - 1, "scroll");
    else if (e.key === "Home" && e.ctrlKey) moveTo(0, "scroll");
    else if (e.key === "End" && e.ctrlKey) moveTo(ordered.length - 1, "scroll");
    else if (e.key === "Enter" && active) void run(active);
    else return;
    e.preventDefault();
  };

  const outcome = active && result?.id === active.id ? result : null;
  const actionText = !active ? "" : outcome ? (outcome.ok ? active.doneLabel : "Didn’t work") : active.actionLabel ?? "Open";

  const panel = (
    <div
      className={cn(
        "@container relative flex h-[min(608px,calc(100dvh-48px))] w-full flex-col overflow-hidden rounded-3xl text-neutral-100",
        // Smoked glass: dark enough to read on, clear enough to catch what is behind it.
        "border border-white/[0.12] border-t-white/[0.2] bg-[linear-gradient(115deg,rgba(17,17,18,0.9)_0%,rgba(20,20,21,0.86)_45%,rgba(38,38,40,0.74)_100%)] backdrop-blur-[28px] backdrop-saturate-150",
        "shadow-[inset_0_1.5px_0_0_rgba(255,255,255,0.06),0_40px_100px_-20px_rgba(0,0,0,0.9),0_8px_24px_-6px_rgba(0,0,0,0.6)]",
        !inline && [
          "-translate-y-2 scale-[0.98] opacity-0 transition-[opacity,translate,scale] duration-[180ms] ease-[cubic-bezier(0.4,0,1,1)]",
          "group-data-[state=open]/cp2:translate-y-0 group-data-[state=open]/cp2:scale-100 group-data-[state=open]/cp2:opacity-100",
          "group-data-[state=open]/cp2:duration-[260ms] group-data-[state=open]/cp2:ease-[cubic-bezier(0.32,0.72,0,1)]",
          "motion-reduce:translate-y-0 motion-reduce:scale-100",
        ],
        className
      )}
    >
      <style>{CSS}</style>

      <div className="flex h-16 shrink-0 items-center gap-3.5 px-5">
        <IconSearch aria-hidden className="size-5 shrink-0 text-neutral-400" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          aria-label="Search"
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => {
            nextMove.current = "place";
            setQuery(e.target.value);
            setIndex(0);
            setResult(null);
            listRef.current?.scrollTo({ top: 0 });
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className="h-full min-w-0 flex-1 bg-transparent text-lg tracking-tight text-neutral-100 outline-none placeholder:text-neutral-500"
        />
      </div>

      <div className="flex min-h-0 flex-1">
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Results"
          onScroll={updateFade}
          className={cn(
            "v-cp2-list min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2 [scrollbar-color:rgba(255,255,255,0.22)_transparent] [scrollbar-width:thin]"
          )}
        >
          <div role="presentation" className="relative">
            <span
              ref={highlightRef}
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 rounded-xl border border-white/[0.09] bg-white/[0.08] opacity-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] transition-transform duration-[160ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            />
            {groups.map(([name, rows], g) => (
              <div key={name} role="group" aria-labelledby={`${baseId}-group-${g}`}>
                <div id={`${baseId}-group-${g}`} className={cn("px-3 pb-2 text-xs font-medium text-neutral-400", g === 0 ? "pt-1" : "pt-4")}>
                  {name}
                </div>
                {rows.map((item) => (
                  <div
                    key={item.id}
                    id={optionId(item.id)}
                    role="option"
                    aria-selected={item === active}
                    onPointerMove={(e) => {
                      if (e.pointerType === "mouse" && item !== active) moveTo(ordered.indexOf(item), "slide");
                    }}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setIndex(ordered.indexOf(item));
                      void run(item);
                    }}
                    className="relative z-[1] flex h-12 cursor-pointer select-none items-center gap-4 rounded-xl px-3 [scroll-margin-block:32px]"
                  >
                    <AppIcon item={item} />
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium tracking-tight">{item.label}</span>
                    {item.type && <span className="shrink-0 text-[13px] text-neutral-400">{item.type}</span>}
                  </div>
                ))}
              </div>
            ))}
          </div>
          {!ordered.length && (
            <div className="flex flex-col items-center gap-1 px-6 pt-24 text-center">
              <p className="text-[15px] font-medium tracking-tight">Nothing matches “{query.trim()}”</p>
              <p className="text-[13px] text-neutral-400">Try fewer letters or another word.</p>
            </div>
          )}
        </div>

        {/* The preview. Hidden when the palette itself is narrow, whatever the screen. */}
        {preview && (
          <div className="hidden w-[49%] shrink-0 flex-col overflow-hidden px-5 pt-1 @[680px]:flex">
            <div className="relative grid min-h-0 w-full flex-1 place-items-center overflow-hidden rounded-2xl bg-white/[0.045] shadow-[inset_0_1px_0_rgba(255,255,255,0.03)] [&_img]:size-full [&_img]:object-cover">
              {active && (
                <div key={active.id} className={cn("v-cp2-settle grid place-items-center", active.preview != null && "size-full")}>
                  {active.preview ?? <AppIcon item={active} large />}
                </div>
              )}
            </div>
            <div className="h-[200px] shrink-0 pt-5">
              {active && (
                <div key={active.id} className="v-cp2-text">
                  <p className="truncate text-[17px] font-semibold tracking-tight">{active.label}</p>
                  <p className="mt-1 h-5 truncate text-[13px] text-neutral-400">{active.description}</p>
                  <dl className="mt-4">
                    {active.type && <Fact label="Type">{active.type}</Fact>}
                    {active.group && <Fact label="In">{active.group}</Fact>}
                    {active.details?.map((d) => (
                      <Fact key={d.label} label={d.label}>
                        {d.value}
                      </Fact>
                    ))}
                  </dl>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex h-16 shrink-0 items-center justify-between gap-3 px-3">
        <div className="flex items-center gap-2">
          <span className="hidden @[680px]:block">
            <RoundToggle label="Preview" pressed={preview} onToggle={() => setPreview((v) => !v)}>
              {preview ? <IconLayoutSidebarRightFilled /> : <IconLayoutSidebarRight />}
            </RoundToggle>
          </span>
          <RoundToggle label="Sound" pressed={sound} onToggle={() => setSound((v) => !v)}>
            {sound ? <IconVolume /> : <IconVolumeOff />}
          </RoundToggle>
          {controls}
        </div>

        <div className="flex h-11 min-w-0 items-center rounded-full border border-white/[0.12] bg-white/[0.05] p-1 text-[13px] font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_2px_8px_rgba(0,0,0,0.25)]">
          {active && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void run(active)}
              className="flex h-full min-w-0 cursor-pointer items-center gap-2.5 rounded-full pl-3.5 pr-2 outline-none transition-colors duration-150 hover:bg-white/[0.07] focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40"
            >
              <span key={actionText} className="v-cp2-text truncate">
                {actionText}
              </span>
              <Key>{outcome ? outcome.ok ? <IconCheck /> : <IconAlertTriangle /> : <IconCornerDownLeft />}</Key>
            </button>
          )}
          {!inline && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex h-full shrink-0 cursor-pointer items-center gap-2.5 rounded-full pl-3.5 pr-2 text-neutral-300 outline-none transition-colors duration-150 hover:bg-white/[0.07] focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40"
            >
              Close
              <Key>esc</Key>
            </button>
          )}
        </div>
        <span className="sr-only" role="status">
          {outcome ? actionText : ""}
        </span>
      </div>
    </div>
  );

  if (inline) return panel;

  return (
    <dialog
      ref={dialogRef}
      aria-label="Command palette"
      // Let the exit play instead of closing at once.
      onCancel={(e) => {
        e.preventDefault();
        setOpen(false);
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
      className={cn(
        "group/cp2 m-auto max-h-none w-[calc(100vw-24px)] max-w-[944px] overflow-visible border-0 bg-transparent p-0 outline-none",
        "backdrop:bg-black/50 backdrop:opacity-0 backdrop:transition-opacity backdrop:duration-[180ms]",
        "data-[state=open]:backdrop:opacity-100 data-[state=open]:backdrop:duration-[260ms]"
      )}
    >
      {panel}
    </dialog>
  );
}

export default CommandPalette2;
