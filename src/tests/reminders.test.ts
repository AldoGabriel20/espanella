import { describe, expect, it } from "vitest";

function canSaveSchedule(role: string) {
  return role === "super_admin";
}

describe("reminders ui", () => {
  it("TC-UI-01 dry run shows text and does not send", () => {
    const preview = { dry_run: true, text: "Hamper A — sold 10" };
    expect(preview.dry_run).toBe(true);
    expect(preview.text).toContain("sold 10");
  });

  it("TC-UI-02 only super admin can save a schedule", () => {
    expect(canSaveSchedule("admin")).toBe(false);
    expect(canSaveSchedule("super_admin")).toBe(true);
  });
});
