# ShelfBooks — real 3D books that drop onto a shelf and pull out to show their cover

A row of books stands spine-out on a wooden plank. Every book is a true 3D box built from CSS faces:
- a front cover (a real cover image, or a typeset one in the book's colours)
- a back cover
- a spine with the title running down it
- a striped page block
- a top edge

When the row scrolls into view, the books drop onto the shelf one after another with a little bounce, each tipped slightly as it falls. Hovering over a spine (or focusing or tapping it) makes the book slide forward, lift off the plank and turn to show its cover, while its slot on the shelf widens to make room. The others stay put. Spines vary in thickness, so the row looks like a real shelf, not a grid.

This doc covers **only the books and the shelf they stand on**. No card around them, no filters, no details panel. Wire those up yourself with `onPick`.

Part of the **Postcard aesthetic** section. See [README](./README.md) for the shared palette.

> **For the implementing Claude:** reproduce this exactly. The 3D comes from one `preserve-3d` box per book, turned `rotateY(90deg)` at rest so only the spine faces you. **Never put a CSS `filter` (or `opacity < 1`) on the `preserve-3d` element or its ancestors inside the button.** Either flattens the 3D and the faces collapse. Dimming is done on the outer button, which has no 3D of its own.

## Requirements

- React 18+, **Tailwind CSS v4**, `framer-motion` 11+.
- Client component (`"use client"`).
- Cover images at roughly 2:3. Open Library (`https://covers.openlibrary.org/b/isbn/<ISBN>-L.jpg`) is a good free source. Download them into `/public` rather than hot-linking.

## 1. (Optional) palette tokens

```css
@theme static {
  --color-pc-ink: #2e2a33;    /* shelf outline */
  --color-pc-kraft: #d2b48c;  /* the plank */
  --font-pc-hand: "Caveat", cursive;
}
```

## 2. Add the component

`ShelfBooks.tsx`:

```tsx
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
};

const INK = "var(--color-pc-ink, #2e2a33)";
const KRAFT = "var(--color-pc-kraft, #d2b48c)";
const HAND = "var(--font-pc-hand, 'Caveat', cursive)";

// Spine thickness varies per book, so the row looks like a real shelf.
const depthOf = (i: number) => 34 + ((i * 13) % 16);

function DrawnCover({ book }: { book: ShelfBook }) {
  return (
    <div className="flex h-full w-full flex-col justify-between p-4" style={{ background: book.spine, color: book.ink }}>
      <span className="block h-px w-10 bg-current opacity-50" />
      <span className="text-[22px] font-medium leading-[1.05]">{book.title}</span>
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
  active,
  dim,
  entered,
  onPick,
}: {
  book: ShelfBook;
  i: number;
  H: number;
  W: number;
  active: boolean;
  dim: boolean;
  entered: boolean;
  onPick: () => void;
}) {
  const D = depthOf(i);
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
            <DrawnCover book={book} />
          )}
          {/* a soft sheen across the jacket */}
          <span className="pointer-events-none absolute inset-0 bg-linear-to-r from-white/0 via-white/15 to-white/0" />
        </div>

        {/* back cover */}
        <div
          className="absolute inset-0 rounded-l-[3px] [backface-visibility:hidden]"
          style={{ background: book.spine, transform: `translateZ(${-D / 2}px) rotateY(180deg)` }}
        />

        {/* spine (left side) */}
        <div
          className="absolute top-0 flex flex-col items-center justify-between overflow-hidden border-y border-black/15 py-3 [backface-visibility:hidden]"
          style={{
            width: D,
            height: H,
            left: (W - D) / 2,
            background: `linear-gradient(90deg, rgba(0,0,0,0.18), rgba(255,255,255,0.08) 40%, rgba(0,0,0,0.12)), ${book.spine}`,
            color: book.ink,
            transform: `rotateY(-90deg) translateZ(${W / 2}px)`,
          }}
        >
          <span className="block h-px w-[60%] bg-current opacity-50" />
          <span className="max-h-[70%] rotate-180 overflow-hidden whitespace-nowrap text-[13px] font-medium leading-none [writing-mode:vertical-rl]">
            {book.short ?? book.title}
          </span>
          <span className="font-mono text-[9px] uppercase opacity-80">
            {book.author
              .split(" ")
              .map((w) => w[0])
              .join("")}
          </span>
        </div>

        {/* page block (right side) */}
        <div
          className="absolute top-[3px] [backface-visibility:hidden]"
          style={{
            width: D - 4,
            height: H - 6,
            left: (W - D) / 2 + 2,
            background: "repeating-linear-gradient(90deg, #fbf8f1 0 1px, #e9e2d3 1px 2px)",
            transform: `rotateY(90deg) translateZ(${W / 2 - 3}px)`,
          }}
        />

        {/* top edge */}
        <div
          className="absolute left-0 [backface-visibility:hidden]"
          style={{
            width: W - 3,
            height: D - 4,
            top: (H - D) / 2 + 2,
            background: "repeating-linear-gradient(180deg, #fbf8f1 0 1px, #e9e2d3 1px 2px)",
            transform: `rotateX(90deg) translateZ(${H / 2 - 1}px)`,
          }}
        />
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

export default function ShelfBooks({
  books,
  height = 228,
  width = 152,
  plank = true,
  dimmed,
  onPick,
  className,
}: {
  books: ShelfBook[];
  /** Book height in px. */
  height?: number;
  /** Cover width in px. Spines are 34–49 px whatever this is. */
  width?: number;
  /** Draw the wooden plank and brackets under the books. */
  plank?: boolean;
  /** Books this returns true for fade back, e.g. when filtering by genre. */
  dimmed?: (book: ShelfBook, i: number) => boolean;
  /** Called with the pulled-out book's index, or null when the pointer leaves the shelf. */
  onPick?: (i: number | null) => void;
  className?: string;
}) {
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
            H={height}
            W={width}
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
```

## 3. Use it

```tsx
import { useState } from "react";
import ShelfBooks, { type ShelfBook } from "@/components/ShelfBooks";

const books: ShelfBook[] = [
  { title: "Norwegian Wood", author: "Haruki Murakami", cover: "/books/norwegian-wood.jpg", spine: "#2f4a3a", ink: "#f1e6c8" },
  { title: "Kafka on the Shore", author: "Haruki Murakami", cover: "/books/kafka.jpg", spine: "#1d3557", ink: "#f4d9a8" },
  { title: "A Man Called Ove", author: "Fredrik Backman", cover: "/books/ove.jpg", spine: "#e8c547", ink: "#2b2b2b" },
  // no cover: a typeset one is drawn in the spine colours
  { title: "Life Is What You Make It", short: "Life Is What You Make It", author: "Preeti Shenoy", spine: "#f2b8a2", ink: "#3d2a2a" },
];

export default function Reading() {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <>
      <ShelfBooks books={books} onPick={setPicked} />
      <p>{picked === null ? "hover a spine to pull a book out" : books[picked].title}</p>
    </>
  );
}
```

Filter without removing books (they fade back but keep their place):

```tsx
<ShelfBooks books={books} dimmed={(_, i) => genre !== null && books[i].genre !== genre} />
```

(Add your own fields such as `genre` or `year` to the type. The component ignores anything it doesn't use.)

### Props

| Prop | Default | What it does |
| --- | --- | --- |
| `books` | — | The books, left to right. |
| `height` | `228` | Book height in px. |
| `width` | `152` | Cover width in px (the size when pulled out). |
| `plank` | `true` | Draw the kraft plank and two brackets. |
| `dimmed` | — | Return `true` to fade a book back. It keeps its place on the shelf. |
| `onPick` | — | Called with the pulled-out index, or `null` when the pointer leaves the shelf. |
| `className` | — | Extra classes on the scroll container. |

## How it works (base knowledge)

- **One box per book.** A `W × H` element with `transform-style: preserve-3d` holds five faces:
  - The front is pushed forward by half the spine depth (`translateZ(D/2)`) and the back is pushed the other way and turned around.
  - The spine is turned `-90deg` on Y and pushed out by half the cover width, so it sits on the left edge. The page block mirrors it on the right edge.
  - The top edge is turned `90deg` on X.
  - Every face has `backface-visibility: hidden`, so only the faces turned towards you are drawn.
- **Resting vs pulled out.** At rest the whole box is turned `rotateY(90deg)`, so the spine faces you. Picked, it turns to `rotateY(14deg)` (cover facing you, slightly angled) and lifts `-14px`. The button around it animates its width from the spine depth to the cover width, so the neighbours slide aside instead of overlapping.
- **The drop-in.** Before the row is in view, every book waits at `y: -260`, tipped `rotateZ(-8deg)` and invisible. On entering the viewport they spring down one after another (`delay: i × 0.07s`). Reduced motion skips the fall.
- **Why the dimming lives on the button:** `opacity < 1` on a `preserve-3d` element forces it flat (the browser has to composite it as one 2D layer). The button has no 3D of its own, so fading it is safe.
- **Overflow.** The row can be wider than its container when a book is out, so the container scrolls sideways with its scrollbar hidden. Trackpads and touch can still swipe it.

## Tips

- Pick `spine` from the cover's dominant colour and `ink` for contrast. The spine is what people see most.
- About 6–12 books per row reads best. More than that and the drop-in takes too long. Lower the `0.07` stagger if you need more.
- If a cover image is really a scan of a title page, leave `cover` out. The drawn cover looks better than a bad photo.
