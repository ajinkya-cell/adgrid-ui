"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { CLEAN, CLEAN_FONT, EASE, GLOSS_BG, GLOSS_SHADOW, KEY_SHADOW } from "./material";
import { GlossSheen } from "./GlossSheen";

// A checkbox in the Clean material. Unchecked it is a flat pale key with a faint grey check
// already sketched in, so the box shows what it does; checked it becomes the glossy black key with
// a white check that draws itself and the layered shadow that lifts it off the tray. A real
// <input type="checkbox"> underneath carries the state, the label click and the keyboard.

export interface CleanCheckboxProps {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  label?: ReactNode;
  disabled?: boolean;
  /** Box 32, 44 or 56px. Default "md". */
  size?: "sm" | "md" | "lg";
  name?: string;
  value?: string;
  className?: string;
}

const SIZES = {
  sm: { box: 32, radius: 10, icon: 14, text: "text-[15px]", gap: 10 },
  md: { box: 44, radius: 14, icon: 18, text: "text-[18px]", gap: 14 },
  lg: { box: 56, radius: 18, icon: 22, text: "text-[22px]", gap: 16 },
};

export function CleanCheckbox({
  checked: controlled,
  defaultChecked = false,
  onCheckedChange,
  label,
  disabled = false,
  size = "md",
  name,
  value,
  className,
}: CleanCheckboxProps) {
  const [inner, setInner] = useState(defaultChecked);
  const on = controlled ?? inner;
  const s = SIZES[size];
  const id = useId();

  return (
    <label
      htmlFor={id}
      data-state={on ? "checked" : "unchecked"}
      className={cn(
        "group/cc inline-flex select-none items-center",
        disabled ? "cursor-not-allowed opacity-45" : "cursor-pointer",
        className
      )}
      style={{ gap: s.gap, fontFamily: CLEAN_FONT }}
    >
      <input
        id={id}
        type="checkbox"
        name={name}
        value={value}
        checked={on}
        disabled={disabled}
        onChange={(e) => {
          if (controlled === undefined) setInner(e.target.checked);
          onCheckedChange?.(e.target.checked);
        }}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="relative grid shrink-0 place-items-center transition-transform duration-100 group-active/cc:scale-[0.96] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-black/40 motion-reduce:!transition-none"
        style={{ width: s.box, height: s.box, borderRadius: s.radius }}
      >
        {/* The pale key underneath, and the black key that fades and settles in over it. */}
        <span className="absolute inset-0" style={{ borderRadius: s.radius, background: CLEAN.key, boxShadow: KEY_SHADOW }} />
        <span
          className="absolute inset-0 motion-reduce:!transition-none"
          style={{
            borderRadius: s.radius,
            background: GLOSS_BG,
            boxShadow: GLOSS_SHADOW,
            opacity: on ? 1 : 0,
            transform: on ? "scale(1)" : "scale(0.92)",
            transition: on
              ? `opacity 180ms ${EASE}, transform 320ms cubic-bezier(0.34, 1.4, 0.5, 1)`
              : `opacity 220ms ease-out, transform 220ms ease-out`,
          }}
        >
          <GlossSheen radius={s.radius} />
        </span>
        <svg width={s.icon} height={s.icon} viewBox="0 0 24 24" fill="none" className="relative">
          {/* The sketched grey check, then the white one drawing over it. */}
          <path d="M5 12.5 9.8 17 19 7.5" stroke={CLEAN.inkFaint} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: on ? 0 : 1, transition: `opacity 160ms ${EASE}` }} />
          <path
            d="M5 12.5 9.8 17 19 7.5"
            stroke="#ffffff"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            pathLength={1}
            className="motion-reduce:!transition-none"
            style={{
              strokeDasharray: 1,
              strokeDashoffset: on ? 0 : 1,
              transition: on ? `stroke-dashoffset 300ms ${EASE} 60ms` : `stroke-dashoffset 120ms ease-out`,
            }}
          />
        </svg>
      </span>
      {label != null && (
        <span className={cn("font-normal tracking-[-0.01em]", s.text)} style={{ color: CLEAN.ink }}>
          {label}
        </span>
      )}
    </label>
  );
}

export default CleanCheckbox;
