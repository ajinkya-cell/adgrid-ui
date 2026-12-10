"use client";

// The light inside the black key (see material.ts). Two blurred layers inset from the edge, so the
// tint lands a few pixels in and fades before it reaches the border:
// - a pale grey-blue sheen across the upper part, strongest a little below the top edge;
// - a soft shade inside the bottom, so the key curves away underneath.
// Place it as the first child of a relatively positioned key, behind the label.
export function GlossSheen({ radius, inset = 3 }: { radius: number; inset?: number }) {
  const r = Math.max(0, radius - inset);
  return (
    <span aria-hidden className="pointer-events-none absolute overflow-hidden" style={{ inset: 0, borderRadius: radius }}>
      <span
        className="absolute"
        style={{
          inset,
          borderRadius: r,
          background:
            "linear-gradient(180deg, rgba(196,206,224,0.20) 0%, rgba(196,206,224,0.10) 22%, rgba(196,206,224,0) 50%)",
          filter: "blur(2.5px)",
        }}
      />
      <span
        className="absolute"
        style={{
          inset,
          borderRadius: r,
          boxShadow: "inset 0 -6px 8px -4px rgba(0,0,0,0.45)",
          filter: "blur(1.5px)",
        }}
      />
    </span>
  );
}

export default GlossSheen;
