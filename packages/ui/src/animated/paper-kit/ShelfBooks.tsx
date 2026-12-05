"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

export type ShelfBook = {
  title: string;
  author: string;
  /** Cover image. Without one, a typeset cover is drawn in `spine` / `ink`. */
  cover?: string;
  /** Spine and back-cover colour. */
  spine: string;
  /** Text colour on the spine. */
  ink: string;
  /** Shorter title for the spine, if the full one is too long. */
  short?: string;
  /**
   * The book's real size in inches: cover width, height and spine thickness
   * (e.g. a 6 × 9 in paperback, 1.2 in thick). Scaled by `ppi`. Without it the
   * book uses the shelf's `width` / `height` and a varied spine.
   */
  size?: { w: number; h: number; d: number };
  /** Hard boards that overhang the page block. Paperbacks sit flush. */
  hardcover?: boolean;
};

export type ShelfBooksProps = {
  books: ShelfBook[];
  /** Book height in px. */
  height?: number;
  /** Cover width in px. Spines are 34–49 px whatever this is. Books with a `size` ignore this and `height`. */
  width?: number;
  /** Pixels per inch for books that give their real `size`. */
  ppi?: number;
  /** Draw the wooden plank and brackets under the books. */
  plank?: boolean;
  /** Books this returns true for fade back, e.g. when filtering by genre. */
  dimmed?: (book: ShelfBook, i: number) => boolean;
  /** Called with the pulled-out book's index, or null when the pointer leaves the shelf. */
  onPick?: (i: number | null) => void;
  className?: string;
};

const INK = "var(--color-pc-ink, #2e2a33)";
const KRAFT = "var(--color-pc-kraft, #d2b48c)";
const HAND = "var(--font-pc-hand, 'Caveat', cursive)";
const SANS = "var(--font-inter, 'Inter'), ui-sans-serif, system-ui, sans-serif";

// Page edges: fine uneven lines (two periods so they don't look ruled), darker where
// the block meets the covers. `dir` is the direction the pages stack in.
const pages = (dir: "90deg" | "180deg") =>
  `linear-gradient(${dir}, rgba(70,50,25,0.22), rgba(70,50,25,0) 16%, rgba(70,50,25,0) 84%, rgba(70,50,25,0.22)),` +
  `repeating-linear-gradient(${dir}, rgba(120,95,60,0.18) 0 1px, transparent 1px 3px),` +
  `repeating-linear-gradient(${dir}, rgba(120,95,60,0.12) 0 1px, transparent 1px 7px), #f8f2e4`;

// Spine thickness varies per book, so the row looks like a real shelf.
const depthOf = (i: number) => 34 + ((i * 13) % 16);

function DrawnCover({ book, W }: { book: ShelfBook; W: number }) {
  // Shrink the title so its longest word fits the cover (≈0.6em per character).
  const longest = Math.max(...book.title.split(/\s+/).map((w) => w.length));
  const size = Math.min(22, Math.floor((W - 34) / (longest * 0.6)));
  return (
    <div className="flex h-full w-full flex-col justify-between p-4" style={{ background: book.spine, color: book.ink }}>
      <span className="block h-px w-10 bg-current opacity-50" />
      <span className="font-medium leading-[1.05]" style={{ fontSize: size }}>{book.title}</span>
      <span className="text-[18px]" style={{ fontFamily: HAND }}>
        {book.author}
      </span>
    </div>
  );
}

function Book3D({
  book,
  i,
  H,
  W,
  D,
  active,
  dim,
  entered,
  onPick,
}: {
  book: ShelfBook;
  i: number;
  H: number;
  W: number;
  D: number;
  active: boolean;
  dim: boolean;
  entered: boolean;
  onPick: () => void;
}) {
  // Hardcover boards overhang the pages by ~1/8 in and are ~2 px thick; paperbacks sit flush.
  const o = book.hardcover ? Math.max(2, Math.round(H * 0.013)) : 1;
  const b = book.hardcover ? 2 : 1;
  const title = book.short ?? book.title;
  const board = `linear-gradient(rgba(0,0,0,0.22), rgba(0,0,0,0.22)), ${book.spine}`; // cover-board edge
  const titleSize = Math.max(7, Math.min(13, Math.round(D * 0.42)));
  const surname = book.author.split(" ").slice(-1)[0];
  const reduced = useReducedMotion();
  const fallen = { y: -260, rotateY: 90, rotateZ: -8, opacity: 0 };

  return (
    <motion.button
      type="button"
      onClick={onPick}
      onMouseEnter={onPick}
      onFocus={onPick}
      aria-pressed={active}
      aria-label={`${book.title} by ${book.author}`}
      className="relative shrink-0 outline-none"
      style={{ height: H, perspective: 1100 }}
      initial={false}
      // the slot widens from spine-width to cover-width when the book is pulled out
      animate={{ width: active ? W + 18 : D + 2, opacity: dim ? 0.35 : 1 }}
      transition={{ type: "spring", stiffness: 210, damping: 26 }}
    >
      {/* the book itself: a preserve-3d box. No filter or opacity on this element. */}
      <motion.div
        className="absolute bottom-0 left-1/2"
        style={{ width: W, height: H, marginLeft: -W / 2, transformStyle: "preserve-3d" }}
        initial={reduced ? false : fallen}
        animate={
          entered
            ? { y: active ? -14 : 0, rotateY: active ? 14 : 90, rotateZ: 0, opacity: 1 }
            : fallen
        }
        transition={
          entered && !active
            ? { type: "spring", stiffness: 260, damping: 20, delay: reduced ? 0 : i * 0.07 }
            : { type: "spring", stiffness: 190, damping: 22 }
        }
      >
        {/* front cover */}
        <div
          className="absolute inset-0 overflow-hidden rounded-r-[3px] border border-black/20 [backface-visibility:hidden]"
          style={{ transform: `translateZ(${D / 2}px)`, boxShadow: "inset 4px 0 6px -2px rgba(0,0,0,0.35)" }}
        >
          {book.cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={book.cover} alt={`Cover of ${book.title}`} className="h-full w-full object-cover" draggable={false} />
          ) : (
            <DrawnCover book={book} W={W} />
          )}
          {/* a soft sheen across the jacket */}
          <span className="pointer-events-none absolute inset-0 bg-linear-to-r from-white/0 via-white/15 to-white/0" />
        </div>

        {/* back cover */}
        <div
          className="absolute inset-0 rounded-l-[3px] [backface-visibility:hidden]"
          style={{ background: book.spine, transform: `translateZ(${-D / 2}px) rotateY(180deg)` }}
        />

        {/* spine (left side): reads top to bottom, title above the author, like a real book */}
        <div
          className="absolute top-0 flex flex-col items-center justify-between gap-2 overflow-hidden border-y border-black/15 py-2.5 [backface-visibility:hidden]"
          style={{
            width: D,
            height: H,
            left: (W - D) / 2,
            // rounded spine: dark at both hinges, a soft highlight a third of the way across
            background: `linear-gradient(90deg, rgba(0,0,0,0.3), rgba(255,255,255,0.1) 35%, rgba(0,0,0,0.04) 60%, rgba(0,0,0,0.28)), ${book.spine}`,
            color: book.ink,
            transform: `rotateY(-90deg) translateZ(${W / 2}px)`,
            fontFamily: SANS,
          }}
        >
          <span
            className="min-h-0 shrink overflow-hidden whitespace-nowrap font-semibold leading-none [writing-mode:vertical-rl]"
            style={{ fontSize: titleSize }}
          >
            {title}
          </span>
          {D >= 20 && (
            <span className="shrink-0 whitespace-nowrap text-[9px] font-medium leading-none opacity-80 [writing-mode:vertical-rl]">{surname}</span>
          )}
        </div>

        {/* fore-edge (right side): the page block between the two cover boards */}
        <div
          className="absolute top-0 [backface-visibility:hidden]"
          style={{ width: D, height: H, left: (W - D) / 2, transform: `rotateY(90deg) translateZ(${W / 2 - o}px)` }}
        >
          <span className="absolute inset-y-0 left-0" style={{ width: b, background: board }} />
          <span className="absolute" style={{ left: b, right: b, top: o, bottom: o, background: pages("90deg") }} />
          <span className="absolute inset-y-0 right-0" style={{ width: b, background: board }} />
        </div>

        {/* top edge: pages from the spine to the fore-edge, boards either side */}
        <div
          className="absolute left-0 [backface-visibility:hidden]"
          style={{ width: W, height: D, top: (H - D) / 2, transform: `rotateX(90deg) translateZ(${H / 2 - o}px)` }}
        >
          <span className="absolute inset-x-0 top-0" style={{ height: b, background: board }} />
          <span className="absolute" style={{ left: 1, right: o, top: b, bottom: b, background: pages("180deg") }} />
          <span className="absolute inset-x-0 bottom-0" style={{ height: b, background: board }} />
        </div>
      </motion.div>

      {/* contact shadow on the plank */}
      <motion.span
        aria-hidden
        className="absolute -bottom-1 left-1/2 h-2 -translate-x-1/2 rounded-[50%] bg-black/25 blur-[3px]"
        animate={{ width: active ? W * 0.9 : D, opacity: active ? 0.5 : 0.35 }}
      />
    </motion.button>
  );
}

export function ShelfBooks({
  books,
  height = 228,
  width = 152,
  ppi = 26,
  plank = true,
  dimmed,
  onPick,
  className,
}: ShelfBooksProps) {
  const [pick, setPick] = useState<number | null>(null);
  const [entered, setEntered] = useState(false);

  const choose = (i: number | null) => {
    setPick(i);
    onPick?.(i);
  };

  return (
    <motion.div
      className={`relative overflow-x-auto pb-1 pt-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className ?? ""}`}
      onViewportEnter={() => setEntered(true)}
      viewport={{ once: true, amount: 0.3 }}
      onMouseLeave={() => choose(null)}
    >
      <div className="flex min-w-max items-end gap-[3px] px-4">
        {books.map((b, i) => (
          <Book3D
            key={b.title}
            book={b}
            i={i}
            H={b.size ? Math.round(b.size.h * ppi) : height}
            W={b.size ? Math.round(b.size.w * ppi) : width}
            D={b.size ? Math.max(8, Math.round(b.size.d * ppi)) : depthOf(i)}
            active={pick === i}
            dim={!!dimmed?.(b, i)}
            entered={entered}
            onPick={() => choose(i)}
          />
        ))}
      </div>
      {plank && (
        <>
          <div
            aria-hidden
            className="h-4 min-w-max rounded-[2px]"
            style={{ background: KRAFT, border: `1.5px solid ${INK}` }}
          />
          <div aria-hidden className="mx-8 flex h-4 justify-between">
            <span className="w-3" style={{ borderLeft: `1.5px solid ${INK}`, borderRight: `1.5px solid ${INK}`, borderBottom: `1.5px solid ${INK}`, opacity: 0.6 }} />
            <span className="w-3" style={{ borderLeft: `1.5px solid ${INK}`, borderRight: `1.5px solid ${INK}`, borderBottom: `1.5px solid ${INK}`, opacity: 0.6 }} />
          </div>
        </>
      )}
    </motion.div>
  );
}

export default ShelfBooks;
