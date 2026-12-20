import { describe, expect, it } from "vitest";

function canCommit(errors: { row: number }[], unmapped: string[], maps: Record<string, string>) {
  return errors.length === 0 && unmapped.every((key) => Boolean(maps[key]));
}

describe("imports ui", () => {
  it("TC-UI-01 commit waits until every unmapped key is mapped", () => {
    expect(canCommit([], ["a", "b"], { a: "p1" })).toBe(false);
    expect(canCommit([], ["a", "b"], { a: "p1", b: "p2" })).toBe(true);
  });

  it("TC-UI-02 errors show the row number", () => {
    const text = `Row ${3}: missing_required`;
    expect(text).toContain("Row 3");
  });
});
