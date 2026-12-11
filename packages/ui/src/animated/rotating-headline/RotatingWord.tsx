"use client";

import { useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "../../lib/utils";
import { DECORATIONS, type Decoration, type DecorationName } from "./decorations";

// One slot in a sentence that changes word. A swap runs in three beats: the old word's dressing
// comes off, the old word blurs away while the new one blurs in over it (the slot's width easing to
// the new word so the rest of the line slides along), and then the new word's dressing goes on.
// Under reduced motion the words switch outright and only the dressing fades.

export interface RotatingWordItem {
  text: string;
  /** A built-in decoration by name, or any component taking `{ children, active }`. */
  decoration?: DecorationName | Decoration;
}

export interface RotatingWordProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  words: RotatingWordItem[];
  /** Which word is showing. Change it to swap. */
  index: number;
}

const EASE = [0.32, 0.72, 0, 1] as const;
const UNDRESS_MS = 180;
const SWAP_MS = 520;
const BLUR = "blur(10px)";

const decorationOf = (item: RotatingWordItem): Decoration =>
  typeof item.decoration === "function" ? item.decoration : DECORATIONS[item.decoration ?? "plain"];

function Word({ item, active }: { item: RotatingWordItem; active: boolean }) {
  const Deco = decorationOf(item);
  return <Deco active={active}>{item.text}</Deco>;
}

export function RotatingWord({ words, index, className, ...rest }: RotatingWordProps) {
  const reduce = useReducedMotion() ?? false;
  const target = ((index % words.length) + words.length) % words.length;
  const [shown, setShown] = useState(target);
  const [leaving, setLeaving] = useState<number | null>(null);
  const [dressed, setDressed] = useState(true);
  // The word on show, for the timers; kept in step wherever `shown` is set.
  const shownRef = useRef(target);

  // Each word is measured once, dressed-off, in a hidden layer; dressings never change a word's box.
  const measureRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [widths, setWidths] = useState<number[]>([]);
  useLayoutEffect(() => {
    const measure = () => setWidths(measureRefs.current.map((el) => el?.getBoundingClientRect().width ?? 0));
    measure();
    const ro = new ResizeObserver(measure);
    measureRefs.current.forEach((el) => el && ro.observe(el));
    let alive = true;
    document.fonts?.ready.then(() => alive && measure());
    return () => {
      alive = false;
      ro.disconnect();
    };
  }, [words]);

  useEffect(() => {
    if (target === shownRef.current) return;
    setDressed(false);
    const undress = reduce ? 0 : UNDRESS_MS;
    const swap = window.setTimeout(() => {
      setLeaving(shownRef.current);
      shownRef.current = target;
      setShown(target);
    }, undress);
    const dress = window.setTimeout(() => {
      setLeaving(null);
      setDressed(true);
    }, undress + (reduce ? 0 : SWAP_MS));
    return () => {
      window.clearTimeout(swap);
      window.clearTimeout(dress);
    };
  }, [target, reduce]);

  const width = widths[shown];
  const fade = { duration: SWAP_MS / 1000, ease: EASE };

  return (
    <motion.span
      className={cn("relative inline-grid justify-items-start whitespace-nowrap align-baseline", className)}
      initial={false}
      animate={{ width: width ? width : "auto" }}
      transition={reduce ? { duration: 0 } : fade}
      {...(rest as object)}
    >
      {leaving !== null && leaving !== shown && !reduce && (
        <motion.span
          key={`out-${leaving}`}
          aria-hidden
          className="pointer-events-none [grid-area:1/1]"
          initial={{ opacity: 1, filter: "blur(0px)" }}
          animate={{ opacity: 0, filter: BLUR }}
          transition={fade}
        >
          <Word item={words[leaving]} active={false} />
        </motion.span>
      )}
      <motion.span
        key={`in-${shown}`}
        className="[grid-area:1/1]"
        initial={leaving !== null && !reduce ? { opacity: 0, filter: BLUR } : false}
        animate={{ opacity: 1, filter: "blur(0px)" }}
        transition={fade}
      >
        <Word item={words[shown]} active={dressed} />
      </motion.span>

      <span aria-hidden className="pointer-events-none invisible absolute left-0 top-0 flex flex-col items-start">
        {words.map((item, i) => (
          <span
            key={`${item.text}-${i}`}
            ref={(el) => {
              measureRefs.current[i] = el;
            }}
            className="whitespace-nowrap"
          >
            <Word item={item} active={false} />
          </span>
        ))}
      </span>
    </motion.span>
  );
}
