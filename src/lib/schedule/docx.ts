// The week as a Word file (landscape), same rows and order as the PDF, so a parent can change it later.
import { buildDocx, p, type Block, type Cell, type Table } from "../docx";
import { dayCount, DAYS, filledBlocks, filledSubjects, fmtDuration, span, weekTotals, whoName } from "./calc";
import { FOOTER, TITLE } from "./layout";
import type { ScheduleData } from "./types";

const TEXT2 = "454E4B";
const TEXT3 = "6B726F";
const cell = (text: string, width: number, o: { bold?: boolean; color?: string; shade?: string; align?: Cell["align"] } = {}): Cell => ({
  width,
  align: o.align,
  shade: o.shade,
  paras: [p(text, { bold: o.bold, color: o.color, size: 9 })],
});

export function scheduleBlocks(d: ScheduleData): Block[] {
  const days = dayCount(d);
  const kids = d.perChild ? d.kids.filter((k) => k.name.trim()) : [];
  const blocks: Block[] = [p(TITLE, { font: "serif", size: 18, after: 2 })];
  blocks.push(
    p([...(kids.length ? [{ text: `${kids.map((k) => k.name.trim()).join(" · ")}    `, size: 9, color: TEXT3 }] : []), { text: "Week of ____________", size: 9, color: TEXT3 }], { after: 2 }),
  );
  blocks.push(p("", { rule: true, after: 8 }));
  const time = d.kind === "time";
  const first = time ? 0.12 : 0.22;
  const extra = time ? 0 : 0.08 + 0.08;
  const dw = (1 - first - extra) / days;
  const head = (t: string, w: number, align?: Cell["align"]) => cell(t, w, { bold: true, color: TEXT2, shade: "F4F6F5", align });
  const table: Table = {
    kind: "table",
    borders: "grid",
    rows: [
      {
        header: true,
        cells: [
          head(time ? "Time" : "Subject", first),
          ...(time ? [] : [head("Each day", 0.08)]),
          ...DAYS.slice(0, days).map((dn) => head(dn, dw, time ? undefined : "center")),
          ...(time ? [] : [head("Week", 0.08, "right")]),
        ],
      },
    ],
  };
  const tag = (who: string) => (kids.length && who !== "all" ? whoName(d, who) : "");
  if (time) {
    for (const b of filledBlocks(d)) {
      const t = tag(b.who);
      table.rows.push({
        cells: [{ width: first, paras: [p(span(b), { size: 9 }), p(t || `${b.minutes} min`, { size: 8, color: TEXT3 })] }, ...b.cells.slice(0, days).map((c) => cell(c.trim(), dw))],
      });
    }
  } else {
    for (const s of filledSubjects(d)) {
      const t = tag(s.who);
      table.rows.push({
        cells: [
          { width: first, paras: [p(s.name.trim(), { size: 9 }), ...(t ? [p(t, { size: 8, color: TEXT3 })] : [])] },
          cell(`${s.minutes} min`, 0.08, { color: TEXT2 }),
          ...s.days.slice(0, days).map((on) => cell("", dw, { align: "center", shade: on ? undefined : "F1F2F2" })),
          cell(fmtDuration(s.days.slice(0, days).filter(Boolean).length * s.minutes), 0.08, { align: "right" }),
        ],
      });
    }
  }
  blocks.push(table);
  const totals = weekTotals(d)
    .map((t) => (t.name ? `${t.name}: ${fmtDuration(t.minutes)}` : fmtDuration(t.minutes)))
    .join("    ");
  blocks.push(
    p(
      [
        { text: "This week  ", size: 8, color: TEXT3 },
        { text: totals, size: 10 },
      ],
      { before: 10 },
    ),
  );
  blocks.push(p(FOOTER, { size: 8, color: TEXT3, before: 10 }));
  return blocks;
}

export function scheduleDocx(d: ScheduleData): Uint8Array {
  return buildDocx({ title: TITLE, subject: "Weekly homeschool schedule", landscape: true, blocks: scheduleBlocks(d) });
}
