"use client";

import { forwardRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "../lib/utils";
import {
  CLEAN,
  CLEAN_FONT,
  EASE,
  FOCUS,
  GLOSS_BG,
  GLOSS_SHADOW,
  GLOSS_SHADOW_LIFT,
  GLOSS_SHADOW_PRESS,
  KEY_SHADOW,
} from "./material";
import { GlossSheen } from "./GlossSheen";

// A button in the Clean material (see material.ts). "primary" is the glossy black key with the
// layered drop shadow; "soft" is the flat pale key that sits quietly in a white tray. Hover lifts
// the black key a pixel and lengthens its shadow; press settles it down and tightens the shadow,
// so it feels pushed into the surface. Native <button> underneath.

export type CleanButtonVariant = "primary" | "soft";
export type CleanButtonSize = "sm" | "md" | "lg";

export interface CleanButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Default "primary". */
  variant?: CleanButtonVariant;
  /** Height 36, 48 or 60px. Default "md". */
  size?: CleanButtonSize;
  /** Square, for a single icon or digit. Give it an aria-label when it holds only an icon. */
  square?: boolean;
  leadingIcon?: ReactNode;
  children?: ReactNode;
}

const SIZES: Record<CleanButtonSize, { h: number; px: number; text: string; radius: number }> = {
  sm: { h: 36, px: 16, text: "text-[14px]", radius: 12 },
  md: { h: 48, px: 22, text: "text-[16px]", radius: 16 },
  lg: { h: 60, px: 28, text: "text-[19px]", radius: 19 },
};

export const CleanButton = forwardRef<HTMLButtonElement, CleanButtonProps>(function CleanButton(
  { variant = "primary", size = "md", square = false, leadingIcon, className, style, children, disabled, onPointerDown, onPointerUp, onPointerLeave, onPointerEnter, ...rest },
  ref
) {
  const [hover, setHover] = useState(false);
  const [pressed, setPressed] = useState(false);
  const s = SIZES[size];
  const primary = variant === "primary";
  const live = !disabled;

  const shadow = primary
    ? live && pressed
      ? GLOSS_SHADOW_PRESS
      : live && hover
        ? GLOSS_SHADOW_LIFT
        : GLOSS_SHADOW
    : KEY_SHADOW;
  const y = live && primary ? (pressed ? 0.5 : hover ? -1 : 0) : 0;

  return (
    <button
      {...rest}
      ref={ref}
      type={rest.type ?? "button"}
      disabled={disabled}
      data-variant={variant}
      data-state={pressed ? "pressed" : hover ? "hover" : "idle"}
      onPointerEnter={(e) => {
        setHover(true);
        onPointerEnter?.(e);
      }}
      onPointerLeave={(e) => {
        setHover(false);
        setPressed(false);
        onPointerLeave?.(e);
      }}
      onPointerDown={(e) => {
        setPressed(true);
        onPointerDown?.(e);
      }}
      onPointerUp={(e) => {
        setPressed(false);
        onPointerUp?.(e);
      }}
      className={cn(
        "relative inline-flex shrink-0 select-none items-center justify-center gap-2 font-medium tracking-[-0.01em]",
        "disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:!transition-none",
        s.text,
        FOCUS,
        className
      )}
      style={{
        height: s.h,
        width: square ? s.h : undefined,
        paddingInline: square ? 0 : s.px,
        borderRadius: s.radius,
        fontFamily: CLEAN_FONT,
        color: primary ? "#f5f5f5" : CLEAN.inkSoft,
        background: primary ? GLOSS_BG : hover && live ? CLEAN.keyHover : CLEAN.key,
        boxShadow: shadow,
        transform: `translateY(${y}px) scale(${live && pressed ? 0.98 : 1})`,
        // Quick in, softer out: the press lands at once, the release eases back.
        transition: pressed
          ? `transform 90ms ${EASE}, box-shadow 90ms ${EASE}, background-color 120ms ${EASE}, color 120ms ${EASE}`
          : `transform 260ms ${EASE}, box-shadow 260ms ${EASE}, background-color 200ms ${EASE}, color 200ms ${EASE}`,
        ...style,
      }}
    >
      {primary && <GlossSheen radius={s.radius} />}
      <span className="relative inline-flex items-center gap-2">
        {leadingIcon}
        {children}
      </span>
    </button>
  );
});

export default CleanButton;
