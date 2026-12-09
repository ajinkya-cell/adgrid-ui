// Motion tokens for the charts, from transitions.dev: things that travel with the pointer
// (tooltip, crosshair, pearls) glide on MOVE; dimming the rest is quick on the way in and softer
// on the way out.
export const MOVE = "160ms cubic-bezier(0.22, 1, 0.36, 1)";
export const DIM_IN = "opacity 150ms cubic-bezier(0.22, 1, 0.36, 1)";
export const DIM_OUT = "opacity 300ms ease-out";
