// The printed week: US Letter landscape, by time or by subject, one colour per child. A long week
// runs onto more pages with the day header repeated; the week's totals sit on the last page.

import { C, CHILD_COLORS, clean, clip, lines, pen, wrap, type DocLayout, type Item, type Measure } from "../draw";
import { paginate, type Repeat } from "../paginate";
import { dayCount, DAYS, filledBlocks, filledSubjects, fmtDuration, kidIndex, span, weekTotals } from "./calc";
import type { ScheduleData } from "./types";

export const LANDSCAPE = { width: 792, height: 612 };
const SIDE = 40;
const RIGHT = LANDSCAPE.width - SIDE;
const W = RIGHT - SIDE;
const BODY = 8;
const LEAD = 10;
export const FOOTER = "Made with Yearbound";
export const TITLE = "Weekly homeschool schedule";
export const BLANK_ROWS = 12;

export type ScheduleLayoutOptions = { blank?: boolean };

export function layoutSchedule(d: ScheduleData, measure: Measure, opts: ScheduleLayoutOptions = {}): DocLayout {
  const blank = Boolean(opts.blank);
  const flow: Item[] = [];
  const keeps: [number, number][] = [];
  const repeats: Repeat<Item>[] = [];
  const P = pen(flow, measure);
  const days = blank ? 5 : dayCount(d);
  const kind = blank ? "time" : d.kind;
  const kids = !blank && d.perChild ? d.kids.filter((k) => k.name.trim()) : [];
  const color = (who: string) => {
    const i = kidIndex(d, who);
    return who === "all" || i < 0 || !kids.length ? null : CHILD_COLORS[i % CHILD_COLORS.length];
  };

  // ── Header ──────────────────────────────────────────────────────────
  P.text(SIDE, 54, TITLE, "serif", 20, C.ink);
  const names = kids.map((k) => clean(k.name.trim())).join(" · ");
  if (names) {
    const f = clip(names, "sans", 8, W - 200, 7, measure);
    P.text(SIDE, 70, f.text, "sans", f.size, C.text3);
  }
  P.text(RIGHT - 150, 70, "Week of", "sans", 8, C.text3);
  P.line(RIGHT - 114, 71, RIGHT, 71, 0.5, C.box);
  P.line(SIDE, 82, RIGHT, 82, 0.75, C.ink);

  let y = 100;
  // ── Legend (a colour per child) ─────────────────────────────────────
  if (kids.length) {
    let x = SIDE;
    const chip = (label: string, tint: string, text: string) => {
      const tw = measure(label, "sansMedium", 7);
      P.rect(x, y - 9, tw + 16, 13, { fill: tint, r: 6.5 });
      P.text(x + 8, y, label, "sansMedium", 7, text);
      x += tw + 16 + 8;
    };
    chip("Everyone", C.weekend, C.text2);
    kids.forEach((k) => {
      const c = CHILD_COLORS[kidIndex(d, k.id) % CHILD_COLORS.length];
      chip(clip(clean(k.name.trim()), "sansMedium", 7, 120, 7, measure).text, c.tint, c.text);
    });
    y += 18;
  }

  // ── Table ───────────────────────────────────────────────────────────
  const time = kind === "time";
  const firstW = time ? 84 : 168;
  const tailW = time ? 0 : 64; // by subject: minutes per day and the week's time for the row
  const minW = time ? 0 : 52;
  const dayW = (W - firstW - minW - tailW) / days;
  const dayX = (i: number) => SIDE + firstW + minW + i * dayW;
  const head = (top: number): Item[] => {
    const out: Item[] = [];
    const H = pen(out, measure);
    H.rect(SIDE, top, W, 20, { fill: C.fill });
    H.text(SIDE + 8, top + 13, time ? "Time" : "Subject", "sansMedium", 7.5, C.text2);
    if (!time) H.text(SIDE + firstW + 4, top + 13, "Each day", "sansMedium", 7.5, C.text2);
    // Left-aligned over typed cells (by time), centred over tick boxes (by subject).
    for (let i = 0; i < days; i++) {
      if (time) H.text(dayX(i) + 6, top + 13, DAYS[i], "sansMedium", 7.5, C.text2);
      else H.center(dayX(i) + dayW / 2, top + 13, DAYS[i], "sansMedium", 7.5, C.text2);
    }
    if (!time) H.right(RIGHT - 8, top + 13, "Week", "sansMedium", 7.5, C.text2);
    return out;
  };
  const headTop = y;
  flow.push(...head(headTop));
  y += 20;
  const tableTop = y;
  const grid = (top: number, bottom: number) => {
    for (let i = 0; i < days; i++) P.line(dayX(i), top, dayX(i), bottom, 0.5, C.hair);
    if (!time) P.line(RIGHT - tailW, top, RIGHT - tailW, bottom, 0.5, C.hair);
  };

  if (time) {
    const rows = blank ? Array.from({ length: BLANK_ROWS }, () => null) : filledBlocks(d);
    rows.forEach((b, r) => {
      const top = y;
      const col = b ? color(b.who) : null;
      const cellLines = b ? b.cells.slice(0, days).map((c) => (c.trim() ? lines(clean(c.trim()), "sans", BODY, dayW - 12, 4, measure) : [])) : [];
      const tall = Math.max(1, ...cellLines.map((l) => l.length));
      const h = Math.max(blank ? 32 : 30, tall * LEAD + 14);
      if (b) {
        const s = span(b);
        if (s) P.text(SIDE + 8, top + 13, s, "sans", BODY, C.ink);
        P.text(
          SIDE + 8,
          top + 23,
          col ? clip(clean(whoLabel(d, b.who)), "sansMedium", 6.5, firstW - 16, 6, measure).text : `${b.minutes} min`,
          col ? "sansMedium" : "sans",
          6.5,
          col ? col.text : C.text3,
        );
        cellLines.forEach((ls, i) => {
          if (!ls.length) return;
          if (col) P.rect(dayX(i) + 3, top + 3, dayW - 6, h - 6, { fill: col.tint, r: 3 });
          ls.forEach((ln, j) => P.text(dayX(i) + 6, top + 13 + j * LEAD, ln, "sans", BODY, col ? col.text : C.ink));
        });
      } else P.line(SIDE + 8, top + h - 9, SIDE + firstW - 12, top + h - 9, 0.5, C.box);
      grid(top, top + h);
      y = top + h;
      P.line(SIDE, y, RIGHT, y, 0.5, r === rows.length - 1 ? C.rule : C.hair);
      keeps.push([top + 0.5, y - 0.5]);
    });
  } else {
    const rows = filledSubjects(d);
    rows.forEach((s, r) => {
      const top = y;
      const col = color(s.who);
      const nameLines = wrap(clean(s.name.trim()), "sans", BODY, firstW - 16, measure);
      const h = Math.max(28, nameLines.length * LEAD + (col ? 10 : 0) + 12);
      nameLines.forEach((ln, j) => P.text(SIDE + 8, top + 13 + j * LEAD, ln, "sans", BODY, C.ink));
      if (col) P.text(SIDE + 8, top + 13 + nameLines.length * LEAD, clip(clean(whoLabel(d, s.who)), "sansMedium", 6.5, firstW - 16, 6, measure).text, "sansMedium", 6.5, col.text);
      P.text(SIDE + firstW + 4, top + 13, `${s.minutes} min`, "sans", BODY, C.text2);
      for (let i = 0; i < days; i++) {
        const cx = dayX(i) + dayW / 2;
        if (s.days[i]) {
          // A box to tick when it's done (the loop / checklist style).
          P.rect(cx - 5.5, top + 4.5, 11, 11, { fill: col ? col.tint : C.white, stroke: col ? col.solid : C.rule, strokeWidth: 0.75, r: 2 });
        } else P.rect(dayX(i) + 3, top + 3, dayW - 6, h - 6, { fill: C.weekend, r: 3 });
      }
      const mins = s.days.slice(0, days).filter(Boolean).length * s.minutes;
      P.right(RIGHT - 8, top + 13, fmtDuration(mins), "sans", BODY, C.ink);
      grid(top, top + h);
      y = top + h;
      P.line(SIDE, y, RIGHT, y, 0.5, r === rows.length - 1 ? C.rule : C.hair);
      keeps.push([top + 0.5, y - 0.5]);
    });
  }
  repeats.push({ y0: tableTop, y1: y, height: 20, draw: (top) => head(top) });

  // ── Week totals (last page) ─────────────────────────────────────────
  const bottom: Item[] = [];
  const B = pen(bottom, measure);
  const bottomTop = 528;
  B.text(SIDE, bottomTop + 10, "This week", "sans", 6.75, C.text3);
  if (blank) {
    B.line(SIDE, bottomTop + 26, SIDE + 160, bottomTop + 26, 0.5, C.box);
  } else {
    let x = SIDE;
    for (const t of weekTotals(d)) {
      const label = t.name ? `${clean(t.name)}: ${fmtDuration(t.minutes)}` : fmtDuration(t.minutes);
      const f = clip(label, "sans", 9.5, 220, 7, measure);
      if (x + measure(f.text, "sans", f.size) > RIGHT) break;
      B.text(x, bottomTop + 24, f.text, "sans", f.size, C.ink);
      x += measure(f.text, "sans", f.size) + 24;
    }
  }

  const pages = paginate<Item>({
    flow,
    keeps,
    repeats,
    bottom,
    bottomTop,
    limit: 562,
    contTop: 64,
    header: () => {
      const out: Item[] = [];
      const H = pen(out, measure);
      H.text(SIDE, 40, TITLE, "sans", 7.5, C.text3);
      H.line(SIDE, 48, RIGHT, 48, 0.5, C.hair);
      return out;
    },
    footer: (i, n) => {
      const out: Item[] = [];
      const F = pen(out, measure);
      F.text(SIDE, 586, FOOTER, "sans", 6.75, C.text3);
      if (n > 1) F.right(RIGHT, 586, `Page ${i + 1} of ${n}`, "sans", 6.75, C.text3);
      return out;
    },
  });
  return { ...LANDSCAPE, items: pages[0], pages };
}

const whoLabel = (d: ScheduleData, who: string) => d.kids.find((k) => k.id === who)?.name.trim() ?? "";
