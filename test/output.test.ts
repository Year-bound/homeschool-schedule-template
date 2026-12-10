import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { scheduleDocx } from "../src/lib/schedule/docx";
import { BLANK_ROWS } from "../src/lib/schedule/layout";
import { buildSchedulePdf } from "../src/lib/schedule/pdf";
import { emptyData, newBlock, newSubject } from "../src/lib/schedule/store";

const texts = (items: { kind: string; text?: string }[]) => items.filter((i) => i.kind === "text").map((i) => i.text);

describe("PDF", () => {
  it("lays out a one-page landscape week with totals", async () => {
    const d = emptyData();
    d.blocks = [{ ...newBlock("09:00", 45, "b"), cells: ["Math", "Math", "", "", "", ""] }];
    const built = await buildSchedulePdf(d);
    expect(built.layout.width).toBe(792);
    expect(built.layout.pages).toHaveLength(1);
    const t = texts(built.layout.items);
    expect(t).toContain("9:00–9:45");
    expect(t).toContain("1 h 30 min");
    expect(t).toContain("Weekly homeschool schedule");
    const pdf = await PDFDocument.load(built.bytes);
    expect(pdf.getPageCount()).toBe(1);
  });
  it("runs a long week onto more pages and reports unprintable characters", async () => {
    const d = emptyData();
    d.blocks = Array.from({ length: 40 }, (_, i) => ({ ...newBlock(`0${Math.floor(i / 6)}:${String((i % 6) * 10).padStart(2, "0")}`, 15, `b${i}`), cells: ["Reading 📚", "x", "", "", "", ""] }));
    const built = await buildSchedulePdf(d);
    expect(built.layout.pages.length).toBeGreaterThan(1);
    expect(built.missing).toContain("📚");
    expect(texts(built.layout.pages.at(-1)!)).toContain(`Page ${built.layout.pages.length} of ${built.layout.pages.length}`);
  });
  it("by subject prints a tick box per planned day", async () => {
    const d = emptyData();
    d.kind = "subject";
    d.subjects = [newSubject("Math", "s0")];
    const built = await buildSchedulePdf(d);
    const boxes = built.layout.items.filter((i) => i.kind === "rect" && i.w === 11);
    expect(boxes).toHaveLength(5);
  });
  it("blank page has the empty rows", async () => {
    const built = await buildSchedulePdf(emptyData(), { blank: true });
    expect(built.layout.pages).toHaveLength(1);
    expect(BLANK_ROWS).toBe(12);
  });
});

describe("Word", () => {
  it("writes a zip with the schedule text", () => {
    const d = emptyData();
    d.blocks[0].cells[0] = "Math & <Logic>";
    const bytes = scheduleDocx(d);
    expect([bytes[0], bytes[1]]).toEqual([0x50, 0x4b]);
    const s = new TextDecoder().decode(bytes);
    expect(s).toContain("Math &amp; &lt;Logic&gt;");
    expect(s).toContain('w:orient="landscape"');
  });
});
