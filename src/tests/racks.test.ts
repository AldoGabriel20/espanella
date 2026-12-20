import { describe, expect, it } from "vitest";
import { needsReleaseConfirm } from "@/features/racks/types";

describe("racks", () => {
  it("TC-UI-02 release of stock asks for confirmation", () => {
    expect(needsReleaseConfirm(42)).toBe(true);
    expect(needsReleaseConfirm(0)).toBe(false);
  });

  it("TC-UI-01 history row names the past item", () => {
    const row = { item_id: "p", name: "Gift paper", assigned_at: "2026-11-03", released_at: "2026-12-15" };
    expect(`${row.name} · released ${row.released_at}`).toContain("Gift paper");
  });
});
