import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { clear, emptyData, hasContent, load, save, STORAGE_KEY } from "../src/lib/schedule/store";

const mem = new Map<string, string>();
beforeEach(() => {
  mem.clear();
  (globalThis as { window?: unknown }).window = {
    localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) },
  };
});
afterEach(() => delete (globalThis as { window?: unknown }).window);

describe("store", () => {
  it("round-trips through localStorage", () => {
    const d = emptyData();
    d.blocks[0].cells[0] = "Math";
    save(d);
    expect(load()).toEqual(d);
    expect(hasContent(load()!)).toBe(true);
    clear();
    expect(load()).toBeNull();
  });
  it("repairs short or bad rows and rejects other versions", () => {
    mem.set(STORAGE_KEY, JSON.stringify({ v: 1, data: { blocks: [{ id: "b", start: "08:30", minutes: 30, who: "all", cells: ["Math", 3] }], subjects: [{ id: "s", name: "Art", days: [true] }] } }));
    const d = load()!;
    expect(d.blocks[0].cells).toEqual(["Math", "", "", "", "", ""]);
    expect(d.subjects[0].days).toEqual([true, false, false, false, false, false]);
    expect(d.kind).toBe("time");
    mem.set(STORAGE_KEY, JSON.stringify({ v: 2, data: {} }));
    expect(load()).toBeNull();
    mem.set(STORAGE_KEY, "{not json");
    expect(load()).toBeNull();
  });
});
