// Writes a laid-out document with pdf-lib: real, selectable text in the PDF standard fonts
// (Times for the title, Helvetica for the rest), so no font files are bundled or fetched.
// Works in the browser and in Node (tests).

import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import type { DocLayout, FontKey, Measure } from "./draw";

/** missing: characters the standard fonts can't print (shown as "?"); the page warns before download. */
export type Built = { layout: DocLayout; bytes: Uint8Array; missing: string[] };
export type DocMeta = { title: string; subject: string; creator: string };

const FACES: Record<FontKey, StandardFonts> = {
  serif: StandardFonts.TimesRoman,
  sans: StandardFonts.Helvetica,
  sansMedium: StandardFonts.HelveticaBold,
};

function hex(color: string) {
  const n = parseInt(color.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function roundRect(w: number, h: number, r: number): string {
  if (r <= 0) return `M0 0 H${w} V${h} H0 Z`;
  return `M${r} 0 H${w - r} A${r} ${r} 0 0 1 ${w} ${r} V${h - r} A${r} ${r} 0 0 1 ${w - r} ${h} H${r} A${r} ${r} 0 0 1 0 ${h - r} V${r} A${r} ${r} 0 0 1 ${r} 0 Z`;
}

/** Common typographic characters outside the standard fonts' set, swapped for a close equivalent. */
const SWAP: Record<string, string> = { "‑": "-", "‒": "-", "−": "-", " ": " ", " ": " ", " ": " " };

/** Replaces every character a font can't encode, so measuring and drawing never throw. */
export function makeSafe(set: Set<number>, missing: string[]) {
  return (s: string): string => {
    let out = "";
    for (const raw of s) {
      const ch = SWAP[raw] ?? raw;
      if (set.has(ch.codePointAt(0)!)) out += ch;
      else {
        if (!/\s/u.test(ch) && !missing.includes(ch)) missing.push(ch);
        out += /\s/u.test(ch) ? " " : "?";
      }
    }
    return out;
  };
}

export async function buildDocPdf(lay: (measure: Measure) => DocLayout, meta: DocMeta): Promise<Built> {
  const doc = await PDFDocument.create();
  const fonts = {} as Record<FontKey, { font: PDFFont; safe: (s: string) => string }>;
  const missing: string[] = [];
  for (const key of Object.keys(FACES) as FontKey[]) {
    const font = await doc.embedFont(FACES[key]);
    fonts[key] = { font, safe: makeSafe(new Set(font.getCharacterSet()), missing) };
  }
  const measure: Measure = (text, font, size) => fonts[font].font.widthOfTextAtSize(fonts[font].safe(text), size);
  const layout = lay(measure);

  doc.setTitle(meta.title);
  doc.setSubject(meta.subject);
  doc.setCreator(meta.creator);
  doc.setProducer("pdf-lib");

  const H = layout.height;
  for (const items of layout.pages) {
    const page = doc.addPage([layout.width, H]);
    for (const it of items) {
      if (it.kind === "text") {
        if (!it.text) continue;
        const f = fonts[it.font];
        page.drawText(f.safe(it.text), { x: it.x, y: H - it.y, size: it.size, font: f.font, color: hex(it.color) });
      } else if (it.kind === "line") {
        page.drawLine({ start: { x: it.x1, y: H - it.y1 }, end: { x: it.x2, y: H - it.y2 }, thickness: it.width, color: hex(it.color), lineCap: 1 });
      } else if (it.r > 0) {
        page.drawSvgPath(roundRect(it.w, it.h, it.r), {
          x: it.x,
          y: H - it.y,
          color: it.fill ? hex(it.fill) : undefined,
          borderColor: it.stroke ? hex(it.stroke) : undefined,
          borderWidth: it.stroke ? (it.strokeWidth ?? 0.5) : 0,
        });
      } else {
        page.drawRectangle({
          x: it.x,
          y: H - it.y - it.h,
          width: it.w,
          height: it.h,
          color: it.fill ? hex(it.fill) : undefined,
          borderColor: it.stroke ? hex(it.stroke) : undefined,
          borderWidth: it.stroke ? (it.strokeWidth ?? 0.5) : 0,
        });
      }
    }
  }
  return { layout, bytes: await doc.save(), missing };
}
