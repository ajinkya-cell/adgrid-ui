"use client";

import { Fragment, useEffect, useRef, useState, type HTMLAttributes } from "react";
import { useInView } from "framer-motion";
import { cn } from "../../lib/utils";
import { RotatingWord, type RotatingWordItem } from "./RotatingWord";

// A sentence with any number of rotating slots. The slots take turns: one swaps, then the next,
// so the line is never fully new at once and always reads as a sentence.

/** Plain text, or a slot: the list of words it rotates through. `\n` in text breaks the line. */
export type HeadlinePart = string | RotatingWordItem[];

export type RotatingHeadlineSize = "sm" | "md" | "lg";

export interface RotatingHeadlineProps extends Omit<HTMLAttributes<HTMLHeadingElement>, "children"> {
  parts?: HeadlinePart[];
  /** Time between swaps, in ms. Each swap changes one slot. */
  interval?: number;
  /** Display size: 28, 40 or 56px. */
  size?: RotatingHeadlineSize;
  /** Hold the current words. */
  paused?: boolean;
}

export const DEFAULT_PARTS: HeadlinePart[] = [
  "Building at the intersection of\n",
  [
    { text: "branding", decoration: "redline" },
    { text: "design", decoration: "selection" },
    { text: "motion", decoration: "keyframes" },
  ],
  " and ",
  [
    { text: "apps", decoration: "halftone" },
    { text: "technology", decoration: "inspect" },
    { text: "code", decoration: "diff" },
  ],
  ".",
];

const TEXT_SIZE: Record<RotatingHeadlineSize, string> = {
  sm: "text-[28px]",
  md: "text-[40px]",
  lg: "text-[56px]",
};

export function RotatingHeadline({
  parts = DEFAULT_PARTS,
  interval = 2000,
  size = "md",
  paused = false,
  className,
  ...rest
}: RotatingHeadlineProps) {
  const ref = useRef<HTMLHeadingElement>(null);
  const inView = useInView(ref);
  const slotCount = parts.filter((p) => typeof p !== "string").length;
  const [indices, setIndices] = useState<number[]>(() => Array(slotCount).fill(0));
  const turn = useRef(0);

  useEffect(() => {
    if (paused || !inView || slotCount === 0) return;
    const id = window.setInterval(() => {
      const slot = turn.current % slotCount;
      turn.current += 1;
      setIndices((prev) => {
        const next = Array.from({ length: slotCount }, (_, i) => prev[i] ?? 0);
        next[slot] += 1;
        return next;
      });
    }, interval);
    return () => window.clearInterval(id);
  }, [paused, inView, slotCount, interval]);

  // What a screen reader hears: the sentence with each slot's first word, read once, not every swap.
  const label = parts.map((p) => (typeof p === "string" ? p : p[0]?.text ?? "")).join("").replace(/\s+/g, " ");

  let slot = -1;
  return (
    <h2
      ref={ref}
      aria-label={label}
      className={cn(
        "whitespace-pre-line font-medium leading-[1.25] tracking-[-0.025em] text-neutral-100",
        TEXT_SIZE[size],
        className
      )}
      {...rest}
    >
      {parts.map((part, i) => {
        if (typeof part === "string") return <Fragment key={i}>{part}</Fragment>;
        slot += 1;
        return <RotatingWord key={i} aria-hidden words={part} index={indices[slot] ?? 0} />;
      })}
    </h2>
  );
}
