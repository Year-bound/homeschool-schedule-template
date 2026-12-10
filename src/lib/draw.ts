// Drawing kit for the printed schedule: a flat list of text, line and rect items on a page
// (points, y measured down from the top), so the PDF writer and any preview draw from one list.

export type FontKey = "serif" | "sans" | "sansMedium";
export type Measure = (text: string, font: FontKey, size: number) => number;

export type TextItem = { kind: "text"; x: number; y: number; text: string; font: FontKey; size: number; color: string };
export type LineItem = { kind: "line"; x1: number; y1: number; x2: number; y2: number; width: number; color: string };
/** y is the top edge. */
export type RectItem = { kind: "rect"; x: number; y: number; w: number; h: number; r: number; fill?: string; stroke?: string; strokeWidth?: number };
export type Item = TextItem | LineItem | RectItem;

/** pages: every page; items = page 1. */
export type DocLayout = { width: number; height: number; items: Item[]; pages: Item[][] };

export function wrap(text: string, font: FontKey, size: number, maxWidth: number, measure: Measure): string[] {
  if (!text) return [""];
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    const words = para.split(/ +/);
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate, font, size) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) out.push(line);
      // Hard-break a single word wider than the column.
      let rest = word;
      while (measure(rest, font, size) > maxWidth && rest.length > 1) {
        let cut = rest.length - 1;
        while (cut > 1 && measure(rest.slice(0, cut), font, size) > maxWidth) cut--;
        const hy = Math.max(rest.lastIndexOf("-", cut - 1), rest.lastIndexOf("‑", cut - 1)); // break after a hyphen if one fits
        if (hy > 0) cut = hy + 1;
        out.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      line = rest;
    }
    out.push(line);
  }
  return out;
}

export const C = {
  ink: "#17221E",
  text2: "#454E4B",
  text3: "#6B726F",
  text4: "#A2A7A5",
  rule: "#C9CCCB",
  box: "#DADCDB",
  hair: "#E8E9E9",
  fill: "#F4F6F5",
  weekend: "#F1F2F2",
  white: "#FFFFFF",
} as const;

/** One colour per child (tint, deep text, solid), in order. */
export const CHILD_COLORS = [
  { tint: "#E3F5EA", text: "#00784C", solid: "#00AD6E" },
  { tint: "#E2ECFB", text: "#2A5FAE", solid: "#3D7FE0" },
  { tint: "#ECE7FA", text: "#5B3FB8", solid: "#7C5CDB" },
  { tint: "#FDEBDF", text: "#9A4A17", solid: "#EC7A36" },
  { tint: "#FCF4D9", text: "#85600E", solid: "#C9A227" },
  { tint: "#F1F2F2", text: "#454E4B", solid: "#6B726F" },
] as const;

/** A pen that appends to one item list. */
export function pen(items: Item[], measure: Measure) {
  const text = (x: number, y: number, s: string, font: FontKey, size: number, color: string = C.ink) => {
    if (s) items.push({ kind: "text", x, y, text: s, font, size, color });
  };
  return {
    text,
    center: (xc: number, y: number, s: string, font: FontKey, size: number, color: string = C.ink) => text(xc - measure(s, font, size) / 2, y, s, font, size, color),
    right: (xr: number, y: number, s: string, font: FontKey, size: number, color: string = C.ink) => text(xr - measure(s, font, size), y, s, font, size, color),
    line: (x1: number, y1: number, x2: number, y2: number, width = 0.5, color: string = C.rule) => items.push({ kind: "line", x1, y1, x2, y2, width, color }),
    rect: (x: number, y: number, w: number, h: number, o: { fill?: string; stroke?: string; strokeWidth?: number; r?: number } = {}) =>
      items.push({ kind: "rect", x, y, w, h, r: o.r ?? 0, fill: o.fill, stroke: o.stroke, strokeWidth: o.strokeWidth }),
  };
}

/** One line that never passes maxW: shrinks to `min`, then ends in "…". */
export function clip(s: string, font: FontKey, size: number, maxW: number, min: number, measure: Measure): { size: number; text: string } {
  let z = size;
  while (z > min && measure(s, font, z) > maxW) z = Math.round((z - 0.25) * 100) / 100;
  if (measure(s, font, z) <= maxW) return { size: z, text: s };
  let t = s;
  while (t.length > 1 && measure(`${t}…`, font, z) > maxW) t = t.slice(0, -1);
  return { size: z, text: `${t.trimEnd()}…` };
}

/** Text lines wrapped to a width, at most `max` lines (the last ends in "…" when cut). */
export function lines(s: string, font: FontKey, size: number, maxW: number, max: number, measure: Measure): string[] {
  const all = wrap(s, font, size, maxW, measure);
  if (all.length <= max) return all;
  const kept = all.slice(0, max);
  kept[max - 1] = clip(`${kept[max - 1]} ${all[max]}`, font, size, maxW, size, measure).text;
  return kept;
}

/** Strips characters a PDF can't hold (control characters, a tab) so the layout never throws. */
// eslint-disable-next-line no-control-regex -- stripping control characters is the point
export const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, " ");
