import { describe, expect, it } from "vitest";
import { emptyData, newBlock, newSubject } from "../src/lib/schedule/store";
import { check, scheduleFilename } from "../src/lib/schedule/validate";

describe("check", () => {
  it("asks for at least one subject in an empty week", () => {
    expect(check(emptyData()).map((p) => p.message)).toEqual(["Type at least one subject into the week."]);
  });
  it("needs a start time for a filled block", () => {
    const d = emptyData();
    d.blocks = [{ ...newBlock("", 30, "b"), cells: ["Math", "", "", "", "", ""] }];
    expect(check(d)).toEqual([{ field: "start-b", step: "week", message: "Add a start time.", hint: "A block has no start time." }]);
  });
  it("ignores Saturday text when Saturday is off", () => {
    const d = emptyData();
    d.blocks = [{ ...newBlock("08:30", 30, "b"), cells: ["", "", "", "", "", "Art"] }];
    expect(check(d)).toHaveLength(1);
    d.saturday = true;
    expect(check(d)).toEqual([]);
  });
  it("by subject: a named subject needs a day", () => {
    const d = emptyData();
    d.kind = "subject";
    d.subjects = [{ ...newSubject("Math", "s"), days: [false, false, false, false, false, true] }];
    expect(check(d).map((p) => p.hint)).toEqual(["Pick a day for Math."]);
  });
  it("a colour per child needs a named child", () => {
    const d = emptyData();
    d.perChild = true;
    d.blocks[0].cells[0] = "Math";
    expect(check(d).map((p) => p.field)).toEqual(["kid-k0"]);
  });
});

describe("scheduleFilename", () => {
  it("uses the one named child's first name", () => {
    const d = emptyData();
    d.perChild = true;
    d.kids = [
      { id: "k0", name: "Zoë Ann" },
      { id: "k1", name: "" },
    ];
    expect(scheduleFilename(d)).toBe("Zoë-Homeschool-Schedule.pdf");
    d.kids[1].name = "Max";
    expect(scheduleFilename(d)).toBe("Homeschool-Schedule.pdf");
    d.perChild = false;
    expect(scheduleFilename(d)).toBe("Homeschool-Schedule.pdf");
  });
});
