import { dayCount, toMinutes } from "./calc";
import type { ScheduleData } from "./types";

export type ScheduleStep = "setup" | "week";
export type Problem = { field: string; step: ScheduleStep; message: string; hint: string };

export function check(d: ScheduleData): Problem[] {
  const out: Problem[] = [];
  const add = (field: string, step: ScheduleStep, message: string, hint = message) => out.push({ field, step, message, hint });
  const days = dayCount(d);
  if (d.perChild) {
    const named = d.kids.filter((k) => k.name.trim());
    if (!named.length) add(`kid-${d.kids[0]?.id}`, "setup", "Name at least one child, or choose one shared schedule.");
  }
  if (d.kind === "time") {
    d.blocks.forEach((b) => {
      const filled = b.cells.slice(0, days).some((c) => c.trim());
      if (filled && toMinutes(b.start) === null) add(`start-${b.id}`, "week", "Add a start time.", "A block has no start time.");
    });
    if (!d.blocks.some((b) => b.cells.slice(0, days).some((c) => c.trim())))
      add(`cell-${d.blocks[0]?.id ?? "none"}-0`, "week", "Type at least one subject into the week.", "Type at least one subject into the week.");
  } else {
    d.subjects.forEach((s) => {
      if (s.name.trim() && !s.days.slice(0, days).some(Boolean)) add(`days-${s.id}`, "week", "Pick at least one day.", `Pick a day for ${s.name.trim()}.`);
    });
    if (!d.subjects.some((s) => s.name.trim())) add(`subject-${d.subjects[0]?.id ?? "none"}`, "week", "Add at least one subject.");
  }
  return out;
}

export function scheduleFilename(d: ScheduleData): string {
  const names = d.perChild ? d.kids.map((k) => k.name.trim().split(/\s+/)[0]).filter(Boolean) : [];
  const who = names.length === 1 ? `${names[0].replace(/[^\p{L}\p{N}]+/gu, "-")}-` : "";
  return `${who}Homeschool-Schedule.pdf`;
}
