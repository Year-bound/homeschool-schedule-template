import { describe, expect, it } from "vitest";
import { clock, fmtDuration, sortedBlocks, span, toMinutes, weekTotals, filledBlocks } from "../src/lib/schedule/calc";
import { emptyData, newBlock, newSubject, nextBlock } from "../src/lib/schedule/store";

describe("time maths", () => {
  it("parses HH:MM", () => {
    expect(toMinutes("08:30")).toBe(510);
    expect(toMinutes("9:05")).toBe(545);
    expect(toMinutes("24:00")).toBeNull();
    expect(toMinutes("10:60")).toBeNull();
    expect(toMinutes("")).toBeNull();
  });
  it("prints a 12-hour clock without am/pm", () => {
    expect(clock(510)).toBe("8:30");
    expect(clock(780)).toBe("1:00");
    expect(clock(720)).toBe("12:00");
    expect(clock(0)).toBe("12:00");
  });
  it("spans a block", () => {
    expect(span({ start: "08:30", minutes: 30 })).toBe("8:30–9:00");
    expect(span({ start: "12:45", minutes: 45 })).toBe("12:45–1:30");
    expect(span({ start: "", minutes: 30 })).toBe("");
  });
  it("formats durations", () => {
    expect(fmtDuration(150)).toBe("2 h 30 min");
    expect(fmtDuration(60)).toBe("1 h");
    expect(fmtDuration(45)).toBe("45 min");
    expect(fmtDuration(0)).toBe("0 h");
  });
});

describe("blocks", () => {
  it("sorts by start time, untimed last in typed order", () => {
    const bs = [newBlock("10:00", 30, "a"), newBlock("", 30, "x"), newBlock("08:30", 30, "b"), newBlock("", 30, "y")];
    expect(sortedBlocks(bs).map((b) => b.id)).toEqual(["b", "a", "x", "y"]);
  });
  it("starts the next block where the latest one ends, capped at 23:30", () => {
    expect(nextBlock([newBlock("08:30", 45), newBlock("09:00", 30)]).start).toBe("09:30");
    expect(nextBlock([]).start).toBe("08:30");
    expect(nextBlock([newBlock("23:30", 120)]).start).toBe("23:30");
  });
  it("prints rows with text or a start time", () => {
    const d = emptyData();
    d.blocks = [newBlock("", 30, "e"), { ...newBlock("", 30, "t"), cells: ["Math", "", "", "", "", ""] }, newBlock("09:00", 30, "s")];
    expect(filledBlocks(d).map((b) => b.id)).toEqual(["s", "t"]);
  });
});

describe("weekTotals", () => {
  it("counts only filled days of the visible week (shared schedule)", () => {
    const d = emptyData();
    d.blocks = [{ ...newBlock("08:30", 30, "a"), cells: ["Math", "Math", "", "Math", "", "Sat only"] }];
    expect(weekTotals(d)).toEqual([{ id: "all", name: "", minutes: 90 }]);
    d.saturday = true;
    expect(weekTotals(d)[0].minutes).toBe(120);
  });
  it("gives every child the shared rows plus their own", () => {
    const d = emptyData();
    d.perChild = true;
    d.kids = [
      { id: "k0", name: "Ann Lee" },
      { id: "k1", name: "Ben" },
      { id: "k2", name: "  " },
    ];
    d.blocks = [
      { ...newBlock("08:30", 30, "a"), cells: ["Reading", "Reading", "Reading", "Reading", "Reading", ""] },
      { ...newBlock("09:00", 45, "b"), who: "k0", cells: ["Math", "Math", "", "", "", ""] },
    ];
    expect(weekTotals(d)).toEqual([
      { id: "k0", name: "Ann Lee", minutes: 240 },
      { id: "k1", name: "Ben", minutes: 150 },
    ]);
  });
  it("by subject: named subjects × ticked days × minutes", () => {
    const d = emptyData();
    d.kind = "subject";
    d.subjects = [{ ...newSubject("Math", "s0"), minutes: 45 }, newSubject("", "s1"), { ...newSubject("Art", "s2"), days: [true, false, false, false, false, true] }];
    expect(weekTotals(d)[0].minutes).toBe(5 * 45 + 30);
  });
});
