// The Clean material: a light, soft-studio look. Pure white trays float on a pale grey page,
// resting keys are flat pale grey wells, and the one chosen thing is a glossy black key that
// casts the only real shadow on the surface.
//
// How the black key is built (layers, not one shadow):
// 1. Body: charcoal with a faint blue cast, lighter at the top and deepening to near black at the
//    bottom, so it reads as a soft rounded solid rather than a flat fill.
// 2. Edge: the outermost pixel stays dark. No light sits on the edge itself.
// 3. Sheen (GlossSheen.tsx): a separate layer inset a few pixels from the edge and blurred, so the
//    light lands a little inside the key as a pale tint along the upper part and fades out before
//    the edge, with a matching soft shade inside the bottom. That inset is what makes it look like
//    a pillowy moulded key instead of a bevel.
// 4. Drop: a stack of shadows that double in offset and blur (1, 2, 4, 8, 16px), each faint. Summed
//    they give one long, soft shadow that falls mostly downward, with a tight contact shadow at
//    the base. One big blurred shadow looks muddy; the stack looks like real light.

export const CLEAN = {
  page: "#ebebeb",
  tray: "#ffffff",
  key: "#f2f2f2",
  keyHover: "#ececec",
  ink: "#111111",
  inkSoft: "#6b6b6b",
  inkFaint: "#9a9a9a",
} as const;

/** The glossy black key's body. */
export const GLOSS_BG = "linear-gradient(180deg, #3a3c41 0%, #2a2c31 30%, #1c1d21 70%, #111215 100%)";

/** The edge: dark right at the border, nothing bright on it. */
const RIM = "inset 0 0 0 1px rgba(0,0,0,0.55), inset 0 -1px 2px rgba(0,0,0,0.35)";

/** The layered drop at rest, lifted (hover) and pressed. */
const DROP_REST =
  "0 1px 1px rgba(0,0,0,0.14), 0 2px 2px rgba(0,0,0,0.12), 0 4px 4px rgba(0,0,0,0.11), 0 8px 8px -1px rgba(0,0,0,0.11), 0 16px 16px -6px rgba(0,0,0,0.14)";
const DROP_LIFT =
  "0 1px 1px rgba(0,0,0,0.14), 0 2px 2px rgba(0,0,0,0.12), 0 5px 5px rgba(0,0,0,0.11), 0 10px 10px -1px rgba(0,0,0,0.11), 0 20px 20px -6px rgba(0,0,0,0.16)";
const DROP_PRESS =
  "0 1px 1px rgba(0,0,0,0.18), 0 2px 2px rgba(0,0,0,0.12), 0 3px 3px rgba(0,0,0,0.08), 0 6px 6px -2px rgba(0,0,0,0.08)";

export const GLOSS_SHADOW = `${RIM}, ${DROP_REST}`;
export const GLOSS_SHADOW_LIFT = `${RIM}, ${DROP_LIFT}`;
export const GLOSS_SHADOW_PRESS = `${RIM}, ${DROP_PRESS}`;

/** The white tray: barely-there contact line and a big faint ambient shadow. */
export const TRAY_SHADOW =
  "0 0 0 1px rgba(0,0,0,0.025), 0 1px 2px rgba(0,0,0,0.04), 0 8px 24px -8px rgba(0,0,0,0.10), 0 24px 48px -16px rgba(0,0,0,0.08), inset 0 -1px 0 rgba(0,0,0,0.03)";

/** A resting key: flat, with only a hairline of inner shade so it sits in the tray. */
export const KEY_SHADOW = "inset 0 0 0 1px rgba(0,0,0,0.015), inset 0 1px 1px rgba(0,0,0,0.02)";

export const CLEAN_FONT = 'var(--font-inter-loaded), Inter, ui-sans-serif, system-ui, -apple-system, "SF Pro Text", sans-serif';

export const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
export const FOCUS =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black/40";
