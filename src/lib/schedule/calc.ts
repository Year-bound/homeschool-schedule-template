import type { Block, ScheduleData, SubjectRow } from "./types";

export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const DAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const LENGTHS = [15, 20, 30, 45, 60, 75, 90, 120];
export const MAX_KIDS = 6;
export const dayCount = (d: Pick<ScheduleData, "saturday">) => (d.saturday ? 6 : 5);

/** "08:30" → minutes after midnight, or null. */
export function toMinutes(t: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
  if (!m) return null;
  const h = +m[1],
    min = +m[2];
  return h < 24 && min < 60 ? h * 60 + min : null;
}
/** 510 → "8:30", 780 → "1:00" (12-hour, no am/pm: a school day). */
export function clock(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")}`;
}
export const fromMinutes = (mins: number) => `${String(Math.floor(mins / 60) % 24).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;

/** "8:30–9:00" for a block, or "" when the start isn't a time. */
export function span(b: Pick<Block, "start" | "minutes">): string {
  const s = toMinutes(b.start);
  return s === null ? "" : `${clock(s)}–${clock(s + b.minutes)}`;
}

/** 150 → "2 h 30 min", 60 → "1 h", 45 → "45 min", 0 → "0 h". */
export function fmtDuration(mins: number): string {
  if (mins <= 0) return "0 h";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
}

const blockMinutes = (b: Block, days: number) => b.cells.slice(0, days).filter((c) => c.trim()).length * b.minutes;
const subjectMinutes = (s: SubjectRow, days: number) => s.days.slice(0, days).filter(Boolean).length * s.minutes;

/** Rows in time order (blocks with no start time last, in the order typed). */
export function sortedBlocks(blocks: Block[]): Block[] {
  return blocks
    .map((b, i) => ({ b, i, t: toMinutes(b.start) }))
    .sort((x, y) => (x.t ?? 1e9) - (y.t ?? 1e9) || x.i - y.i)
    .map((x) => x.b);
}

/** The week's minutes for each child (or one "all" total for a shared schedule): every block or subject for
 *  "all" counts for every child, a child's own rows only for them. Only filled days count. */
export function weekTotals(d: ScheduleData): { id: string; name: string; minutes: number }[] {
  const days = dayCount(d);
  const rows: { who: string; minutes: number }[] =
    d.kind === "time" ? d.blocks.map((b) => ({ who: b.who, minutes: blockMinutes(b, days) })) : d.subjects.filter((s) => s.name.trim()).map((s) => ({ who: s.who, minutes: subjectMinutes(s, days) }));
  const kids = d.perChild ? d.kids.filter((k) => k.name.trim()) : [];
  if (!kids.length) return [{ id: "all", name: "", minutes: rows.reduce((s, r) => s + r.minutes, 0) }];
  return kids.map((k) => ({ id: k.id, name: k.name.trim(), minutes: rows.filter((r) => r.who === "all" || r.who === k.id).reduce((s, r) => s + r.minutes, 0) }));
}

/** Rows that have something in them (what gets printed). */
export const filledBlocks = (d: ScheduleData) => sortedBlocks(d.blocks).filter((b) => b.cells.slice(0, dayCount(d)).some((c) => c.trim()) || toMinutes(b.start) !== null);
export const filledSubjects = (d: ScheduleData) => d.subjects.filter((s) => s.name.trim());

export const kidIndex = (d: ScheduleData, who: string) => d.kids.findIndex((k) => k.id === who);
export const whoName = (d: ScheduleData, who: string) => (who === "all" ? "Everyone" : d.kids.find((k) => k.id === who)?.name.trim() || "");
