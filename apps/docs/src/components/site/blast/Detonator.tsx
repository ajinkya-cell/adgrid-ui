"use client";

import { useRef, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { RoughHandwriting } from "@ui/animated/roughly/RoughHandwriting";
import { useBlast } from "./BlastProvider";
import "./detonator.css";

const CHARGE_MS = { plate: 520, nav: 340 };

type Props = {
  href?: string;
  size?: "plate" | "nav";
  label?: string;
};

/**
 * A link that arms, charges and then blows the page up into `href`.
 * It stays a real <a>, so middle-click, "open in new tab" and no-JS still work.
 */
export function Detonator({ href = "/contact", size = "plate", label = "Contact me" }: Props) {
  const { detonate } = useBlast();
  const router = useRouter();
  const ref = useRef<HTMLAnchorElement>(null);
  const [state, setState] = useState<"idle" | "armed">("idle");

  const fire = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (state === "armed") return;
    router.prefetch(href);
    setState("armed");
    setTimeout(() => {
      const r = ref.current?.getBoundingClientRect();
      const origin = r ? { x: r.left + (size === "plate" ? 34 : r.width / 2), y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 };
      detonate(href, origin);
      setTimeout(() => setState("idle"), 900);
    }, CHARGE_MS[size]);
  };

  if (size === "nav") {
    return (
      <a
        ref={ref}
        href={href}
        onClick={fire}
        data-state={state}
        className="det-nav whitespace-nowrap rounded-lg px-1.5 py-2 text-[10px] font-medium text-white/60 transition-colors hover:bg-white/[0.06] hover:text-white sm:px-2.5 sm:text-xs"
      >
        {label}
      </a>
    );
  }

  return (
    <a ref={ref} href={href} onClick={fire} data-state={state} className="det" aria-label={label}>
      <span className="det-well" aria-hidden="true">
        <span className="det-btn" />
        <span className="det-cover" />
      </span>
      <RoughHandwriting
        font="reenie-beanie"
        color="#ffffff"
        fontSize={33}
        strokeWidth={1}
        className="det-label inline-flex items-center text-white -rotate-1"
      >
        {label}
      </RoughHandwriting>
    </a>
  );
}
