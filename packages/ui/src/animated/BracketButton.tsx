"use client";

import React from "react";
import { cn } from "../lib/utils";

// A label framed by four corner brackets, lifted from the Developer Portfolio's section titles.
// On hover or keyboard focus the frame fills with the accent colour, a sheen sweeps across once,
// and the corners step outward. Renders an <a> when given an href, otherwise a <button>.

type Size = "sm" | "md" | "lg";

const SIZES: Record<Size, { box: string; corner: string }> = {
  sm: { box: "px-2 py-0.5 text-base", corner: "size-1.5 border-[1.5px]" },
  md: { box: "px-2.5 py-1 text-[26px]", corner: "size-2 border-2" },
  lg: { box: "px-3.5 py-1.5 text-4xl", corner: "size-3 border-[3px]" },
};

// Literal class strings so Tailwind can see them. Each corner keeps only its own two edges.
const CORNERS: Record<Size, string[]> = {
  sm: [
    "left-0 top-0 !border-b-0 !border-r-0 group-hover/bb:-left-0.5 group-hover/bb:-top-0.5 group-focus-visible/bb:-left-0.5 group-focus-visible/bb:-top-0.5",
    "right-0 top-0 !border-b-0 !border-l-0 group-hover/bb:-right-0.5 group-hover/bb:-top-0.5 group-focus-visible/bb:-right-0.5 group-focus-visible/bb:-top-0.5",
    "bottom-0 left-0 !border-r-0 !border-t-0 group-hover/bb:-bottom-0.5 group-hover/bb:-left-0.5 group-focus-visible/bb:-bottom-0.5 group-focus-visible/bb:-left-0.5",
    "bottom-0 right-0 !border-l-0 !border-t-0 group-hover/bb:-bottom-0.5 group-hover/bb:-right-0.5 group-focus-visible/bb:-bottom-0.5 group-focus-visible/bb:-right-0.5",
  ],
  md: [
    "left-0 top-0 !border-b-0 !border-r-0 group-hover/bb:-left-1 group-hover/bb:-top-1 group-focus-visible/bb:-left-1 group-focus-visible/bb:-top-1",
    "right-0 top-0 !border-b-0 !border-l-0 group-hover/bb:-right-1 group-hover/bb:-top-1 group-focus-visible/bb:-right-1 group-focus-visible/bb:-top-1",
    "bottom-0 left-0 !border-r-0 !border-t-0 group-hover/bb:-bottom-1 group-hover/bb:-left-1 group-focus-visible/bb:-bottom-1 group-focus-visible/bb:-left-1",
    "bottom-0 right-0 !border-l-0 !border-t-0 group-hover/bb:-bottom-1 group-hover/bb:-right-1 group-focus-visible/bb:-bottom-1 group-focus-visible/bb:-right-1",
  ],
  lg: [
    "left-0 top-0 !border-b-0 !border-r-0 group-hover/bb:-left-1.5 group-hover/bb:-top-1.5 group-focus-visible/bb:-left-1.5 group-focus-visible/bb:-top-1.5",
    "right-0 top-0 !border-b-0 !border-l-0 group-hover/bb:-right-1.5 group-hover/bb:-top-1.5 group-focus-visible/bb:-right-1.5 group-focus-visible/bb:-top-1.5",
    "bottom-0 left-0 !border-r-0 !border-t-0 group-hover/bb:-bottom-1.5 group-hover/bb:-left-1.5 group-focus-visible/bb:-bottom-1.5 group-focus-visible/bb:-left-1.5",
    "bottom-0 right-0 !border-l-0 !border-t-0 group-hover/bb:-bottom-1.5 group-hover/bb:-right-1.5 group-focus-visible/bb:-bottom-1.5 group-focus-visible/bb:-right-1.5",
  ],
};

interface BaseProps {
  children?: React.ReactNode;
  /** Fill colour on hover, and the colour the corners turn. */
  accent?: string;
  /** Text colour on top of the fill. */
  accentForeground?: string;
  /** Text and corner colour at rest. Defaults to the inherited text colour. */
  color?: string;
  size?: Size;
  /** Sweep a sheen across the fill on hover. */
  sheen?: boolean;
  className?: string;
}

export type BracketButtonProps = BaseProps &
  (
    | ({ href: string } & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof BaseProps | "href">)
    | ({ href?: undefined } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof BaseProps>)
  );

export function BracketButton({
  children = "GitHub",
  accent = "#FCD34D",
  accentForeground = "#0a0a0a",
  color,
  size = "md",
  sheen = true,
  className,
  style,
  ...rest
}: BracketButtonProps) {
  const s = SIZES[size];
  const vars = {
    "--bb-ink": color ?? "currentColor",
    "--bb-accent": accent,
    "--bb-accent-fg": accentForeground,
    ...style,
  } as React.CSSProperties;

  const classes = cn(
    "group/bb relative inline-flex max-w-full items-center font-bold leading-tight tracking-[-0.02em] text-[var(--bb-ink)] no-underline",
    "transition-colors duration-200 hover:text-[var(--bb-accent-fg)] focus-visible:text-[var(--bb-accent-fg)] outline-none",
    "disabled:pointer-events-none disabled:opacity-50",
    s.box,
    className
  );

  const inner = (
    <>
      {/* Accent fill and sheen, clipped to the box */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden bg-[var(--bb-accent)] opacity-0 transition-opacity duration-200 group-hover/bb:opacity-100 group-focus-visible/bb:opacity-100"
      >
        {sheen && (
          <span className="absolute -top-1/2 left-[-40px] h-[200%] w-[22px] rotate-[20deg] bg-gradient-to-r from-white/0 via-white/90 to-white/0 transition-none group-hover/bb:left-[calc(100%_+_40px)] group-hover/bb:transition-[left] group-hover/bb:duration-[600ms] group-hover/bb:ease-out group-focus-visible/bb:left-[calc(100%_+_40px)] group-focus-visible/bb:transition-[left] group-focus-visible/bb:duration-[600ms] motion-reduce:hidden" />
        )}
      </span>
      <span className="relative">{children}</span>
      {CORNERS[size].map((pos) => (
        <span
          key={pos}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute border-[var(--bb-ink)] transition-all duration-200 ease-out group-hover/bb:border-[var(--bb-accent)] group-focus-visible/bb:border-[var(--bb-accent)] motion-reduce:transition-colors",
            s.corner,
            pos
          )}
        />
      ))}
    </>
  );

  if (rest.href !== undefined) {
    const { href, ...anchor } = rest as { href: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>;
    const external = /^https?:\/\//.test(href);
    return (
      <a
        href={href}
        className={classes}
        style={vars}
        {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
        {...anchor}
      >
        {inner}
      </a>
    );
  }

  const { type = "button", ...button } = rest as React.ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button type={type} className={classes} style={vars} {...button}>
      {inner}
    </button>
  );
}
