"use client";

import * as React from "react";
import { useEffect, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import { cn } from "../../lib/utils";
import {
  buildBulbGlowGradient,
  useBulbPositions,
  useSpotlightHover,
} from "./hooks/useSpotlightHover";
import { SPOTLIGHT_THEMES } from "./themes";
import type { SpotlightColorMode, SpotlightTextProps } from "./types";

const DEFAULT_FONT_SIZE = "clamp(3.5rem, 12vw, 9rem)";
const BULB_CHARS = new Set(["i", "j"]);
/** Center of the glyph tittle / ascender dot */
const BULB_TOP = "0.145em";

/*
 * Motion, per the transitions.dev tokens and polish rules:
 * hover-in is quick and direct (--duration-fast 250ms, --ease-smooth-out);
 * hover-out is softer and longer, a cooling filament rather than a switch.
 * Properties are listed one by one, never `transition: all`.
 */
const EASE_SMOOTH_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const LIGHT_IN = `250ms ${EASE_SMOOTH_OUT}`;
const LIGHT_OUT = "600ms ease-out";
const lightTransition = (props: string[], on: boolean) =>
  props.map((p) => `${p} ${on ? LIGHT_IN : LIGHT_OUT}`).join(", ");

function resolveFontSize(fontSize: string | number | undefined): string {
  if (fontSize === undefined) return DEFAULT_FONT_SIZE;
  return typeof fontSize === "number" ? `${fontSize}px` : fontSize;
}

function renderCharacters(
  text: string,
  options: {
    bulbColor: string;
    bulbBloom: string;
    isActive: boolean;
    glowOnly?: boolean;
  }
): ReactNode[] {
  const { bulbColor, bulbBloom, isActive, glowOnly = false } = options;
  const chars: ReactNode[] = [];

  for (let index = 0; index < text.length; index++) {
    const char = text[index]!;

    if (BULB_CHARS.has(char)) {
      chars.push(
        <span key={`${char}-${index}`} className="relative inline-block">
          {!glowOnly && char}
          {glowOnly && char}
          {!glowOnly && (
            <span
              aria-hidden
              data-bulb=""
              className="pointer-events-none absolute left-1/2 rounded-full"
              style={{
                transition: lightTransition(["background-color", "box-shadow", "opacity"], isActive),
                top: BULB_TOP,
                width: "0.065em",
                height: "0.065em",
                minWidth: 4,
                minHeight: 4,
                transform: "translate(-50%, -50%)",
                backgroundColor: isActive ? bulbColor : "transparent",
                boxShadow: isActive ? bulbBloom : "none",
                opacity: isActive ? 1 : 0, // invisible at rest; kept in the DOM to measure the glow from
              }}
            />
          )}
        </span>
      );
    } else {
      chars.push(
        <span key={`${char}-${index}`} className="inline-block">
          {char}
        </span>
      );
    }
  }

  return chars;
}

export function SpotlightText({
  text,
  colorMode = "default",
  theme,
  spotlightRadius = 140,
  fontSize,
  fontWeight = 800,
  letterSpacing = "-0.02em",
  glowColors,
  as: Component = "span",
  className,
  style,
}: SpotlightTextProps) {
  const activeColorMode: SpotlightColorMode =
    colorMode || (theme === "yellow" ? "yellow" : "default");
  const tokens = SPOTLIGHT_THEMES[activeColorMode] || SPOTLIGHT_THEMES.default;
  const resolvedFontSize = resolveFontSize(fontSize);

  const glowCore = glowColors?.core ?? tokens.glowCore;
  const glowMid = glowColors?.mid ?? tokens.glowMid;
  const bulbColor = glowColors?.bulb ?? tokens.bulb;
  const bulbBloom = glowColors?.bloom ?? tokens.bulbBloom;

  const hasBulbChars = [...text].some((c) => BULB_CHARS.has(c));

  const { containerRef, textLayerRef, isHovered, reducedMotion, handlers } =
    useSpotlightHover();

  // The light comes only from the i/j bulbs
  const isActive = isHovered && hasBulbChars;
  const bulbsLit = isActive;

  const bulbCenters = useBulbPositions(textLayerRef, [
    text,
    resolvedFontSize,
    fontWeight,
    letterSpacing,
    activeColorMode,
  ]);

  const sharedTextStyle: CSSProperties = {
    fontSize: resolvedFontSize,
    fontWeight,
    letterSpacing,
    lineHeight: 1,
    fontFamily: "inherit",
    whiteSpace: "pre",
  };

  const charOptions = useMemo(
    () => ({ bulbColor, bulbBloom, isActive: bulbsLit }),
    [bulbColor, bulbBloom, bulbsLit]
  );

  // Ignition: a bulb catches with one short flicker as it lights, like a
  // filament, then holds. Web Animations, so no stylesheet is needed.
  const wasLit = useRef(false);
  useEffect(() => {
    const layer = textLayerRef.current;
    if (bulbsLit && !wasLit.current && layer && !reducedMotion) {
      layer.querySelectorAll<HTMLElement>("[data-bulb]").forEach((bulb, i) => {
        bulb.animate?.(
          [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.55 }, { opacity: 1 }],
          { duration: 220, delay: i * 40, easing: "linear" }
        );
      });
    }
    wasLit.current = bulbsLit;
  }, [bulbsLit, reducedMotion, textLayerRef]);

  const baseCharacters = useMemo(
    () => renderCharacters(text, charOptions),
    [text, charOptions]
  );

  const glowCharacters = useMemo(
    () => renderCharacters(text, { ...charOptions, glowOnly: true }),
    [text, charOptions]
  );

  // The glow layer stays mounted so it can fade both ways
  const glowGradient = useMemo(() => {
    if (bulbCenters.length === 0) return "none";
    return buildBulbGlowGradient(bulbCenters, spotlightRadius, glowCore, glowMid);
  }, [bulbCenters, spotlightRadius, glowCore, glowMid]);

  // Debossed at rest; when lit, the letters lift (the theme's active tokens).
  const baseShadow = `${tokens.debossHighlight}, ${tokens.debossShadow}`;
  const litShadow =
    tokens.activeHighlight && tokens.activeShadow
      ? `${tokens.activeHighlight}, ${tokens.activeShadow}`
      : baseShadow;

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative inline-flex items-center justify-center select-none",
        className
      )}
      style={style}
      {...handlers}
    >
      {React.createElement(
        Component as any,
        {
          ref: textLayerRef,
          className: "relative inline-block",
          style: sharedTextStyle,
        },
        <>
          {/* Base: debossed idle text + subtle bulb marker for measurement and resting state */}
        <span
          className="relative z-[1] block"
          style={{
            ...sharedTextStyle,
            color: tokens.idleText,
            textShadow: isActive && !reducedMotion ? litShadow : baseShadow,
            transition: lightTransition(["text-shadow"], isActive),
          }}
        >
          {baseCharacters}
        </span>

        {/* Glow: radiates from the i/j bulbs, clipped strictly to glyph shapes */}
        {!reducedMotion && hasBulbChars && (
          <span
            aria-hidden
            className="pointer-events-none absolute left-0 top-0 z-[2] block overflow-hidden"
            style={{
              ...sharedTextStyle,
              color: "transparent",
              backgroundImage: glowGradient,
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              WebkitTextFillColor: "transparent",
              opacity: isActive ? 1 : 0,
              transition: lightTransition(["opacity"], isActive),
            }}
          >
            {glowCharacters}
          </span>
        )}

        {/* Reduced motion: static glow on glyphs */}
        {reducedMotion && hasBulbChars && (
          <span
            aria-hidden
            className="pointer-events-none absolute left-0 top-0 z-[2] block"
            style={{
              ...sharedTextStyle,
              color: "transparent",
              backgroundImage: buildBulbGlowGradient(
                bulbCenters.length > 0
                  ? bulbCenters
                  : [{ x: 0, y: 0 }],
                spotlightRadius,
                glowCore,
                glowMid
              ),
              WebkitBackgroundClip: "text",
              backgroundClip: "text",
              WebkitTextFillColor: "transparent",
              opacity: 0.85,
            }}
          >
            {glowCharacters}
          </span>
        )}
      </>
    )}
  </div>
  );
}
