"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import {
  ArrowUpRight01Icon,
  Copy01Icon,
  DashboardSquare01Icon,
  File01Icon,
  GithubIcon,
  Home03Icon,
  Mail01Icon,
  NewTwitterIcon,
  PencilEdit02Icon,
  Search01Icon,
  SidebarRightIcon,
  VolumeHighIcon,
  VolumeOffIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { cn } from "../lib/utils";
import { rankMatches } from "../primitives/search";
import { GasButton } from "./GasButton";

// The second command palette: a list on the left, a picture of where you are about to go on the
// right. Every item has a Huge icon in its own pastel; the controls stay grey, so colour always
// means a destination. The button that says what Enter will do is filled with gas in the colour of
// the highlighted item. `color={false}` turns all of it black and white. An item with a `doneLabel` (copying, say) keeps the palette open and confirms there.
//
// A native <dialog> gives the focus trap, Escape and focus return. The search field keeps focus
// throughout; the list is driven through aria-activedescendant.

export interface CommandPalette2Item {
  id: string;
  label: string;
  /** Heading the row sits under. Default "Results". */
  group?: string;
  /** Any icon from @hugeicons/core-free-icons. */
  icon?: IconSvgElement;
  /** Colour of the icon, any CSS colour. Pastels read best. Default near-white. */
  color?: string;
  /** A few sentences under the title in the preview. Up to four lines show. */
  description?: string;
  /** Picture of the destination, shown full width. Without one, the icon is shown large. */
  image?: string;
  /** Anything else to show in place of the picture. */
  preview?: ReactNode;
  /** Extra words the search matches but doesn't show. */
  keywords?: string[];
  /** What Enter does. Default "Open", or "Open link" for full links. */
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
  /** Pastel icons, matching gas in the button, and pictures in colour. Off is black and white. Default true. */
  color?: boolean;
  /** Start with the preview side showing. Default true. */
  defaultPreview?: boolean;
  /** Start with the soft tick on moves switched on. Default false. */
  defaultSound?: boolean;
  /** Handles internal urls, e.g. a router push. Defaults to a full page load. */
  onNavigate?: (url: string) => void;
  /** Render in place instead of as a modal. */
  inline?: boolean;
  className?: string;
}

const EXIT_MS = 180;
/** How long the palette stays after a page is chosen. */
const LEAVE_MS = 240;
const DONE_MS = 1600;

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Geist:wght@400..600&family=Geist+Mono:wght@400..500&display=swap');
@keyframes v-cp2-shot{from{opacity:0;transform:translateY(calc(var(--cp2-dir)*14px)) scale(1.015)}}
@keyframes v-cp2-text{from{opacity:0;transform:translateY(4px);filter:blur(2px)}}
.v-cp2,.v-cp2 .v-cp2-action{font-family:Geist,ui-sans-serif,system-ui,sans-serif}
.v-cp2-mono{font-family:"Geist Mono",ui-monospace,monospace}
.v-cp2-shot{animation:v-cp2-shot 280ms cubic-bezier(0.22,1,0.36,1) both}
.v-cp2-text{animation:v-cp2-text 250ms cubic-bezier(0.22,1,0.36,1) both}
.v-cp2-list{
  --cp2-top:0px;--cp2-bottom:0px;
  mask-image:linear-gradient(180deg,transparent 0,#000 var(--cp2-top),#000 calc(100% - var(--cp2-bottom)),transparent 100%);
}
@media (prefers-reduced-motion:reduce){
  .v-cp2-shot,.v-cp2-text{animation:none}
}`;

const FOCUS = "outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-white/50";

const isLink = (url?: string) => !!url && /^https?:\/\//.test(url);

/**
 * Matches in rank order, gathered under their headings; `ordered` is the order on screen.
 * Descriptions are left out: they mention other items, so they would match nearly everything.
 */
function search(items: CommandPalette2Item[], query: string) {
  const groups = new Map<string, CommandPalette2Item[]>();
  const matches = rankMatches(items, query, (i) => i.label, (i) =>
    [i.label, i.group, ...(i.keywords ?? [])].filter(Boolean).join(" ")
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

function Icon({ icon, size, color, className }: { icon: IconSvgElement; size: number; color?: string; className?: string }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={1.5} color={color ?? "currentColor"} aria-hidden="true" className={cn("shrink-0", className)} />;
}

function Toggle({ label, pressed, onToggle, icon }: { label: string; pressed: boolean; onToggle: () => void; icon: IconSvgElement }) {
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
        "grid size-9 cursor-pointer place-items-center rounded-[10px] transition-[background-color,color,scale] duration-150 hover:bg-white/[0.08] active:scale-[0.97] motion-reduce:active:scale-100",
        FOCUS,
        pressed ? "text-neutral-100" : "text-[#8f8f93]"
      )}
    >
      <Icon icon={icon} size={19} />
    </button>
  );
}

/** What Enter will do. */
function ActionButton({ label, color = "#c4c4c4", burst, onRun, className }: { label: string; color?: string; burst: number; onRun: () => void; className?: string }) {
  return (
    <GasButton color={color} burst={burst} onMouseDown={(e) => e.preventDefault()} onClick={onRun} className={cn("v-cp2-action", FOCUS, className)}>
      <span key={label} className="v-cp2-text">
        {label}
      </span>
    </GasButton>
  );
}

/** The picture of the destination; the icon stands in when there is none or it won't load. */
function Stage({ item }: { item: CommandPalette2Item }) {
  const [failed, setFailed] = useState(false);
  if (item.preview != null) return <>{item.preview}</>;
  if (item.image && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={item.image} alt="" draggable={false} onError={() => setFailed(true)} className="size-full object-cover object-top" />
    );
  }
  return <Icon icon={item.icon ?? File01Icon} size={96} color={item.color} />;
}

// ─── Default content ────────────────────────────────────────────────────────

const INSTALL = "npx shadcn@latest add https://www.voidui.in/r/command-palette-2.json";

export const commandPalette2Items: CommandPalette2Item[] = [
  { id: "home", label: "Home", group: "Pages", icon: Home03Icon, color: "#ffc7a6", description: "An open source set of React components with some weight to them, built on springs, shaders and sound. Read why it exists, see a few featured pieces and meet the person behind it.", url: "/" },
  { id: "gallery", label: "Gallery", group: "Pages", icon: DashboardSquare01Icon, color: "#cfbfff", description: "The components, running live on one page. Hover, click and drag them right there, then open any one of them full size to try its settings.", url: "/gallery", keywords: ["components"] },
  { id: "roughly", label: "Roughly", group: "Pages", icon: PencilEdit02Icon, color: "#ffb3c9", description: "Hand-drawn marks for real text: underlines, circles, highlights, arrows, brackets, sticky notes and handwriting. Adjust one on the page until it looks right, then copy it into your project.", url: "/roughly", keywords: ["sketch", "annotations"] },
  { id: "contact", label: "Contact", group: "Pages", icon: Mail01Icon, color: "#a6e9c5", description: "Who makes Void UI, a few other projects, and the tools behind them. Send an email, book a call, or find the links to GitHub, LinkedIn and X.", url: "/contact", keywords: ["email", "about"] },
  { id: "github", label: "GitHub", group: "Elsewhere", icon: GithubIcon, color: "#a8d3ff", description: "The GitHub profile behind Void UI, with this library and other projects. Opens in a new tab.", url: "https://github.com/ajinkya-cell" },
  { id: "x", label: "X (Twitter)", group: "Elsewhere", icon: NewTwitterIcon, color: "#9fe6e6", description: "@ajinkyacell on X. Opens in a new tab.", url: "https://x.com/ajinkyacell" },
  {
    id: "copy",
    label: "Copy install command",
    group: "Elsewhere",
    icon: Copy01Icon,
    color: "#d2ec9c",
    description: "Puts the shadcn command on your clipboard. Run it in your project and the source of this palette is yours to edit.",
    preview: (
      <code className="v-cp2-mono px-6 text-base leading-[1.7] [overflow-wrap:anywhere]">
        npx shadcn@latest add
        <br />
        https://www.voidui.in/r/command-palette-2.json
      </code>
    ),
    keywords: ["clipboard", "npx", "cli"],
    actionLabel: "Copy",
    doneLabel: "Copied",
    onSelect: () => navigator.clipboard.writeText(INSTALL),
  },
];

// ─── Palette ────────────────────────────────────────────────────────────────

export function CommandPalette2({
  open,
  defaultOpen = false,
  onOpenChange,
  items = commandPalette2Items,
  placeholder = "Search or jump to",
  color = true,
  defaultPreview = true,
  defaultSound = false,
  onNavigate,
  inline = false,
  className,
}: CommandPalette2Props) {
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const controlled = open !== undefined;
  const isOpen = inline || (open ?? ownOpen);

  const [query, setQuery] = useState("");
  // `dir` is the way the highlight last moved, so the preview can arrive from that side.
  const [cursor, setCursor] = useState({ index: 0, dir: 1 });
  const [preview, setPreview] = useState(defaultPreview);
  const [sound, setSound] = useState(defaultSound);
  const [result, setResult] = useState<{ id: string; ok: boolean } | null>(null);
  // Goes up each time a row or Enter runs an item, so the button shows the press.
  const [burst, setBurst] = useState(0);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<HTMLSpanElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const resultTimer = useRef(0);
  const leaveTimer = useRef(0);
  // How the next highlight move behaves: keys scroll to it, searches place it without sliding.
  const nextMove = useRef<"slide" | "scroll" | "place">("place");

  const baseId = useId();
  const listId = `${baseId}-list`;
  const optionId = (id: string) => `${baseId}-option-${id}`;

  const shown = useMemo(() => (color ? items : items.map((item) => ({ ...item, color: undefined }))), [items, color]);
  const { groups, ordered } = useMemo(() => search(shown, query), [shown, query]);
  const activeIndex = Math.min(cursor.index, ordered.length - 1);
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

  // Open: showModal, then flip to "open" a frame later so the entrance transitions. The page is
  // held still meanwhile.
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

  // Closing the palette while it is on its way to a page calls that off.
  useEffect(
    () => () => {
      window.clearTimeout(leaveTimer.current);
      leaveTimer.current = 0;
    },
    [isOpen]
  );

  /** Start fresh next time. */
  const reset = useCallback(() => {
    nextMove.current = "place";
    setQuery("");
    setCursor({ index: 0, dir: 1 });
    setResult(null);
  }, []);

  // Close: let the exit play, then close the element.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (inline || isOpen || !dialog?.open) return;
    const timer = window.setTimeout(() => {
      dialog.close();
      reset();
    }, EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [inline, isOpen, reset]);

  // The browser can close a dialog on its own, e.g. a second Escape. Its event can also arrive
  // late, after the palette has been opened again, so check it really is closed.
  const onClosed = () => {
    if (!isOpen || dialogRef.current?.open) return;
    reset();
    setOpen(false);
  };

  // Fetch the pictures once the palette opens, so moving down the list doesn't wait for them.
  useEffect(() => {
    if (!isOpen || !preview) return;
    for (const { image } of items) if (image) new Image().src = image;
  }, [isOpen, preview, items]);

  /** Fade the ends of the list only where there is more to scroll to. */
  const updateFade = useCallback(() => {
    const list = listRef.current;
    if (!list) return;
    const below = list.scrollHeight - list.clientHeight - list.scrollTop;
    list.style.setProperty("--cp2-top", `${Math.min(28, Math.max(0, list.scrollTop))}px`);
    list.style.setProperty("--cp2-bottom", `${Math.min(28, Math.max(0, below))}px`);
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
      audio.current = null;
    },
    []
  );

  const find = (text: string) => {
    nextMove.current = "place";
    setQuery(text);
    setCursor({ index: 0, dir: 1 });
    setResult(null);
    listRef.current?.scrollTo({ top: 0 });
  };

  const tick = () => {
    if (!sound) return;
    audio.current ??= new AudioContext();
    playTick(audio.current);
  };

  const moveTo = (next: number, how: "slide" | "scroll") => {
    if (!ordered.length) return;
    const index = (next + ordered.length) % ordered.length;
    if (index === activeIndex) return;
    nextMove.current = how;
    setCursor({ index, dir: next > activeIndex ? 1 : -1 });
    setResult(null);
    tick();
  };

  const run = async (item: CommandPalette2Item) => {
    if (leaveTimer.current) return;
    tick();
    // Links open at once: browsers block a new tab that comes later than the click.
    if (isLink(item.url)) window.open(item.url, "_blank", "noopener,noreferrer");
    if (!item.doneLabel) {
      void item.onSelect?.();
      // Stay just long enough to see the button respond.
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      leaveTimer.current = window.setTimeout(
        () => {
          leaveTimer.current = 0;
          if (item.url && !isLink(item.url)) {
            if (onNavigate) onNavigate(item.url);
            else window.location.assign(item.url);
          }
          if (!inline) setOpen(false);
        },
        still ? 0 : LEAVE_MS
      );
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

  const runWithBurst = (item: CommandPalette2Item) => {
    setBurst((n) => n + 1);
    void run(item);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    // Enter and arrows belong to the input method while it is composing.
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown") moveTo(activeIndex + 1, "scroll");
    else if (e.key === "ArrowUp") moveTo(activeIndex - 1, "scroll");
    else if (e.key === "Home" && e.ctrlKey) moveTo(0, "scroll");
    else if (e.key === "End" && e.ctrlKey) moveTo(ordered.length - 1, "scroll");
    else if (e.key === "Enter" && active) runWithBurst(active);
    else return;
    // Handled here, so page-level arrow shortcuts don't fire as well.
    e.preventDefault();
    e.stopPropagation();
  };

  const outcome = active && result?.id === active.id ? result : null;
  const actionLabel =
    active && (outcome ? (outcome.ok ? active.doneLabel! : "Failed, try again") : active.actionLabel ?? (isLink(active.url) ? "Open link" : "Open"));

  // The outer box measures the room there is; the panel inside it changes width.
  const panel = (
    <div className={cn("v-cp2 pointer-events-none @container w-full max-w-[960px]", inline && "mx-auto", className)}>
      <style>{CSS}</style>
      <div
        className={cn(
          "pointer-events-auto relative mx-auto flex h-[min(560px,calc(100dvh-48px))] w-full overflow-hidden rounded-3xl text-left text-neutral-100",
          "border border-white/[0.12] bg-[rgba(17,17,18,0.82)] backdrop-blur-[28px]",
          color ? "backdrop-saturate-[1.4]" : "backdrop-saturate-0",
          "shadow-[inset_0_1.5px_0_rgba(255,255,255,0.08),0_40px_100px_-20px_rgba(0,0,0,0.9)]",
          preview ? "max-w-[400px] @[680px]:max-w-[960px]" : "max-w-[400px]",
          inline
            ? "transition-[max-width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            : [
                "scale-[0.96] opacity-0 [transition:max-width_300ms_cubic-bezier(0.22,1,0.36,1),opacity_180ms_ease-out,scale_180ms_ease-out]",
                "group-data-[state=open]/cp2:scale-100 group-data-[state=open]/cp2:opacity-100",
                "group-data-[state=open]/cp2:[transition:max-width_300ms_cubic-bezier(0.22,1,0.36,1),opacity_260ms_cubic-bezier(0.22,1,0.36,1),scale_260ms_cubic-bezier(0.22,1,0.36,1)]",
                "motion-reduce:scale-100",
              ]
        )}
      >
        <div className={cn("flex w-full max-w-[398px] shrink-0 flex-col", preview && "@[680px]:w-[min(388px,42cqw)]")}>
          <div className="flex h-16 shrink-0 items-center gap-[13px] pl-5 pr-2">
            <Icon icon={Search01Icon} size={22} className="text-[#8f8f93]" />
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
              onChange={(e) => find(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={placeholder}
              className="h-full min-w-0 flex-1 bg-transparent text-[17px] tracking-[-0.015em] text-neutral-100 outline-none placeholder:text-[#8f8f93]"
            />
            {!inline && (
              <button
                type="button"
                aria-label="Close"
                onClick={() => setOpen(false)}
                className={cn("v-cp2-mono h-9 shrink-0 cursor-pointer rounded-[10px] px-2 text-xs font-medium text-[#8f8f93] transition-colors duration-150 hover:text-neutral-100", FOCUS)}
              >
                esc
              </button>
            )}
          </div>

          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label="Results"
            onScroll={updateFade}
            className="v-cp2-list min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 [scrollbar-color:rgba(255,255,255,0.2)_transparent] [scrollbar-width:thin]"
          >
            <div role="presentation" className="relative">
              <span
                ref={highlightRef}
                aria-hidden
                className="pointer-events-none absolute inset-x-0 top-0 h-11 rounded-[10px] bg-white/[0.08] opacity-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)] transition-transform duration-[160ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              />
              {groups.map(([name, rows], g) => (
                <div key={name} role="group" aria-labelledby={`${baseId}-group-${g}`}>
                  <div id={`${baseId}-group-${g}`} className={cn("px-3 text-[13px] leading-[18px] text-[#8f8f93]", g === 0 ? "h-7 pt-0.5" : "h-11 pt-[18px]")}>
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
                        moveTo(ordered.indexOf(item), "slide");
                        runWithBurst(item);
                      }}
                      className={cn(
                        "relative flex h-11 cursor-pointer select-none items-center gap-[13px] px-3 transition-colors duration-150 [scroll-margin-block:28px]",
                        item === active ? "text-neutral-100" : "text-neutral-400"
                      )}
                    >
                      <Icon icon={item.icon ?? File01Icon} size={22} color={item.color ?? "#f5f5f5"} />
                      <span className="min-w-0 flex-1 truncate text-[15px] font-medium tracking-[-0.01em]">{item.label}</span>
                      {isLink(item.url) && <Icon icon={ArrowUpRight01Icon} size={16} className="text-[#8f8f93]" />}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {!ordered.length && (
            <div className="absolute inset-x-0 top-16 max-w-[398px] p-5">
              <p className="text-[15px] font-medium [overflow-wrap:anywhere]">Nothing matches “{query.trim()}”</p>
              <p className="mt-1 text-sm text-neutral-400">Check the spelling or try another word.</p>
              <button
                type="button"
                onClick={() => {
                  find("");
                  inputRef.current?.focus();
                }}
                className={cn("mt-4 h-9 cursor-pointer rounded-[10px] border border-white/[0.12] bg-white/[0.045] px-3.5 text-sm font-medium transition-colors duration-150 hover:bg-white/[0.08]", FOCUS)}
              >
                Clear search
              </button>
            </div>
          )}

          <div className="flex h-[60px] shrink-0 items-center gap-1 px-2.5">
            <span className="hidden @[680px]:block">
              <Toggle label="Preview" pressed={preview} onToggle={() => setPreview((v) => !v)} icon={SidebarRightIcon} />
            </span>
            <Toggle label="Sound" pressed={sound} onToggle={() => setSound((v) => !v)} icon={sound ? VolumeHighIcon : VolumeOffIcon} />
            {active && actionLabel && <ActionButton label={actionLabel} color={active.color} burst={burst} onRun={() => void run(active)} className={cn("ml-auto", preview && "@[680px]:hidden")} />}
          </div>
        </div>

        {/* Its width comes from the outer box, so the picture is uncovered rather than squeezed. */}
        <div
          className={cn(
            "my-2 hidden w-[calc(min(100cqw,960px)-min(388px,42cqw)-10px)] shrink-0 flex-col overflow-hidden rounded-2xl bg-[#0c0c0d] @[680px]:flex",
            "shadow-[inset_0_2px_6px_rgba(0,0,0,0.7),0_1px_0_rgba(255,255,255,0.05)] transition-[visibility] duration-300",
            !preview && "invisible"
          )}
        >
          <div className="grid min-h-0 flex-1 place-items-center overflow-hidden border-b border-white/[0.07]">
            {active ? (
              <div key={active.id} className={cn("v-cp2-shot grid size-full min-h-0 place-items-center overflow-hidden", !color && "grayscale")} style={{ "--cp2-dir": cursor.dir } as CSSProperties}>
                <Stage item={active} />
              </div>
            ) : (
              <Icon icon={Search01Icon} size={96} className="text-white/[0.12]" />
            )}
          </div>
          <div className="flex h-[188px] shrink-0 flex-col px-6 pt-6">
            <div className="flex h-9 shrink-0 items-center justify-between gap-6">
              {active && (
                <p key={active.id} className="v-cp2-text min-w-0 truncate text-[22px] font-semibold tracking-[-0.03em]">
                  {active.label}
                </p>
              )}
              {active && actionLabel && preview && <ActionButton label={actionLabel} color={active.color} burst={burst} onRun={() => void run(active)} />}
            </div>
            {active?.description && (
              <p key={active.id} className="v-cp2-text mt-3 line-clamp-4 max-w-[60ch] text-sm leading-[1.6] text-neutral-400">
                {active.description}
              </p>
            )}
          </div>
        </div>
      </div>
      <span className="sr-only" role="status">
        {outcome ? actionLabel : query && !ordered.length ? "Nothing found" : ""}
      </span>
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
      onClose={onClosed}
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
      className={cn(
        "group/cp2 m-auto max-h-none w-[calc(100vw-24px)] max-w-[960px] overflow-visible border-0 bg-transparent p-0 outline-none",
        "backdrop:bg-black/60 backdrop:opacity-0 backdrop:transition-opacity backdrop:duration-[180ms]",
        "data-[state=open]:backdrop:opacity-100 data-[state=open]:backdrop:duration-[260ms]"
      )}
    >
      {panel}
    </dialog>
  );
}

export default CommandPalette2;
