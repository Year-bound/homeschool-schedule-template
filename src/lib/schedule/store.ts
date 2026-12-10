/** A short id that is unique within this browser session. */
let counter = 0;
export function uid(prefix = "c"): string {
  counter += 1;
  return `${prefix}${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

import { fromMinutes, MAX_KIDS, toMinutes } from "./calc";
import type { Block, Kid, ScheduleData, SubjectRow } from "./types";

/** Everything is kept in this one localStorage key, in this browser only. */
export const STORAGE_KEY = "homeschool-schedule.v1";
const six = <T>(v: T) => [v, v, v, v, v, v];

export const newBlock = (start = "", minutes = 30, id = uid("b")): Block => ({ id, start, minutes, who: "all", cells: six("") });
export const newSubject = (name = "", id = uid("s")): SubjectRow => ({ id, name, minutes: 30, who: "all", days: [true, true, true, true, true, false] });
export const newKid = (id = uid("k")): Kid => ({ id, name: "" });

export function emptyData(): ScheduleData {
  // Static ids, so the first render is the same every time.
  return {
    kind: "time",
    saturday: false,
    perChild: false,
    kids: [newKid("k0"), newKid("k1")],
    blocks: [newBlock("08:30", 30, "b0"), newBlock("09:00", 30, "b1"), newBlock("09:30", 30, "b2")],
    subjects: [newSubject("", "s0"), newSubject("", "s1"), newSubject("", "s2")],
  };
}

/** The next block starts where the last one (in time order) ends. */
export function nextBlock(blocks: Block[]): Block {
  const ends = blocks.map((b) => (toMinutes(b.start) ?? -1) + b.minutes).filter((m) => m > 0);
  return newBlock(ends.length ? fromMinutes(Math.min(Math.max(...ends), 23 * 60 + 30)) : "08:30");
}

export function hasContent(d: ScheduleData): boolean {
  return d.blocks.some((b) => b.cells.some((c) => c.trim())) || d.subjects.some((s) => s.name.trim()) || d.kids.some((k) => k.name.trim());
}

const fit6 = <T>(a: unknown, fill: T, ok: (x: unknown) => x is T): T[] => {
  const arr = Array.isArray(a) ? a.map((x) => (ok(x) ? x : fill)) : [];
  return [...arr, ...six(fill)].slice(0, 6);
};
const isStr = (x: unknown): x is string => typeof x === "string";
const isBool = (x: unknown): x is boolean => typeof x === "boolean";

export function load(): ScheduleData | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { v?: number; data?: Partial<ScheduleData> };
    if (parsed?.v !== 1 || !parsed.data) return null;
    const base = emptyData();
    const d = parsed.data;
    return {
      ...base,
      ...d,
      kids: Array.isArray(d.kids) && d.kids.length ? d.kids.slice(0, MAX_KIDS) : base.kids,
      blocks: Array.isArray(d.blocks) ? d.blocks.map((b) => ({ ...newBlock(), ...b, cells: fit6(b.cells, "", isStr) })) : base.blocks,
      subjects: Array.isArray(d.subjects) ? d.subjects.map((s) => ({ ...newSubject(), ...s, days: fit6(s.days, false, isBool) })) : base.subjects,
    };
  } catch {
    return null;
  }
}

export function save(data: ScheduleData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, data }));
  } catch {
    /* storage full or blocked: the tool still works for this visit */
  }
}

export function clear(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
