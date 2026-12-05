import type { Sketch, SketchRegion } from "./types";

// Turn SVG markup (from Figma, Illustrator, Inkscape…) into a Sketch. Every closed shape becomes a
// region you can fill, in document order (back to front). Open paths and lines (no fill, or
// fill="none") become ink-only `lines`. Transforms are not applied, so flatten them on export.
// Browser only: it uses DOMParser.

const num = (el: Element, name: string) => parseFloat(el.getAttribute(name) ?? "0") || 0;

function toPath(el: Element): string | null {
  switch (el.tagName.toLowerCase()) {
    case "path":
      return el.getAttribute("d");
    case "rect": {
      const x = num(el, "x"), y = num(el, "y"), w = num(el, "width"), h = num(el, "height");
      return w && h ? `M${x} ${y}H${x + w}V${y + h}H${x}Z` : null;
    }
    case "circle": {
      const cx = num(el, "cx"), cy = num(el, "cy"), r = num(el, "r");
      return r ? `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z` : null;
    }
    case "ellipse": {
      const cx = num(el, "cx"), cy = num(el, "cy"), rx = num(el, "rx"), ry = num(el, "ry");
      return rx && ry ? `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z` : null;
    }
    case "polygon":
    case "polyline": {
      const pts = (el.getAttribute("points") ?? "").trim().split(/[\s,]+/).map(Number);
      if (pts.length < 4) return null;
      let d = `M${pts[0]} ${pts[1]}`;
      for (let i = 2; i + 1 < pts.length; i += 2) d += `L${pts[i]} ${pts[i + 1]}`;
      return el.tagName.toLowerCase() === "polygon" ? d + "Z" : d;
    }
    case "line":
      return `M${num(el, "x1")} ${num(el, "y1")}L${num(el, "x2")} ${num(el, "y2")}`;
    default:
      return null;
  }
}

function isInkOnly(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (tag === "line" || tag === "polyline") return true;
  const fill = (el.getAttribute("fill") ?? (el as HTMLElement).style?.fill ?? "").trim();
  return fill === "none";
}

export function sketchFromSvg(markup: string, name = "custom"): Sketch {
  const doc = new DOMParser().parseFromString(markup, "image/svg+xml");
  const svg = doc.querySelector("svg");
  if (!svg) throw new Error("sketchFromSvg: no <svg> element found");

  const viewBox = svg.getAttribute("viewBox") ?? `0 0 ${num(svg, "width") || 440} ${num(svg, "height") || 200}`;
  const regions: SketchRegion[] = [];
  const lines: string[] = [];

  svg.querySelectorAll("path, rect, circle, ellipse, polygon, polyline, line").forEach((el) => {
    if (el.closest("defs, clipPath, mask, symbol")) return;
    const d = toPath(el);
    if (!d) return;
    if (isInkOnly(el)) {
      lines.push(d);
      return;
    }
    let id = el.getAttribute("id") || `region-${regions.length + 1}`;
    if (regions.some((r) => r.id === id)) id = `${id}-${regions.length + 1}`;
    const label = el.getAttribute("aria-label") ?? el.querySelector("title")?.textContent ?? el.getAttribute("id") ?? undefined;
    regions.push({ id, d, label: label || undefined });
  });

  return { name, viewBox, regions, lines };
}
