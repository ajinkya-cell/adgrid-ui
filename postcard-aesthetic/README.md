# Postcard aesthetic components

A set of soft, hand-made components: things that look drawn in pencil, stuck down with washi tape, written by hand, and kept in a sketchbook. Warm cream paper, a quiet pastel palette, charcoal ink and one rose accent. They come from the portfolio built for Vidushi Tiwari, generalised so they work anywhere.

| Component | What it is |
| --- | --- |
| [PaperKit](./paper-kit.md) | The base. One `Paper` card that becomes any sheet in the style (paper, lined, graph, dotted, kraft, pastel, hatch), with every washi tape, a pencil border, dog-ear, paperclip, margin line and holes. Plus `Tape`, `Highlight`, `Sticker`, `PencilRule`, `TornEdge` and the `InkWashProgress` scroll strip. |
| [HandyScroll](./handy-scroll.md) | A pencil-drawn ruler on the right edge. Each section gets a tick, the current one stretches out in rose ink, and a paper tag names where you are. Click to jump. |
| [ShelfBooks](./shelf-books.md) | Real 3D CSS books that drop onto a shelf one by one and pull out, turning to show their cover, when hovered. |
| [SketchMap](./sketch-map.md) | A hand-drawn world map. Pin any city, colour any country, draw routes with a flying paper plane, and zoom to a country or region. |

Start with **PaperKit**. The others sit on (or next to) its paper.

## Shared palette

Every component reads these tokens and falls back to these exact values, so nothing breaks if you skip this. Add it once to set (or re-theme) the whole section:

```css
@theme static {
  /* paper */
  --color-pc-paper: #fbf6ec;
  --color-pc-paper-2: #f4ecdd;
  --color-pc-note: #fffdf6;
  --color-pc-kraft: #d2b48c;
  --color-pc-desk: #efe6d6;

  /* ink */
  --color-pc-ink: #2e2a33;
  --color-pc-ink-soft: #6b6470;
  --color-pc-rose: #c2456b;
  --color-pc-sage-ink: #4f8a5e;

  /* pastels: tape, tints, highlights, country fills */
  --color-pc-blush: #f5bfca;
  --color-pc-lavender: #d8cbf0;
  --color-pc-peach: #f8cfae;
  --color-pc-sage: #c4dfc9;
  --color-pc-butter: #f6e29b;
  --color-pc-sky: #c9e0f2;

  /* handwriting for labels, tags and notes */
  --font-pc-hand: "Caveat", cursive;
}
```

`@theme static` makes Tailwind always output these variables, even when no utility class uses them. The components read them through `var(--color-pc-…)`.

## Fonts that suit it

- **Pally** (Fontshare) for headings and body: round and friendly.
- **Caveat** for handwritten labels and notes.
- **Reenie Beanie** for quick scrawls.
- **Geist Mono** for small dates and numbers.

## House rules

- **Colour is for small things.** Tape, highlights, a country, a pin. Large areas stay cream paper. One rose accent per view.
- **Everything is a little crooked.** Tilt cards −1.5° to 1.5° and vary the seeds, so a page looks pinned up by hand, not printed.
- **Randomness is seeded.** Wobbles and tilts come from a seeded PRNG or a fixed per-index value, never `Math.random()`, so server and client render the same thing.
- **Motion is gentle and springy.** Things drop, settle and peel. Nothing flashes. Every component respects reduced motion.
- **No `filter` on 3D.** A CSS `filter` or `opacity` on a `preserve-3d` element flattens it. Put shadows on the faces or on a wrapper (see ShelfBooks).
