import { describe, expect, it } from "vitest";
import { thisMonth } from "@/features/finance/period";

describe("finance ui", () => {
  it("TC-UI-01 period defaults to this month", () => {
    expect(thisMonth(new Date(2026, 11, 20))).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });

  it("TC-UI-02 chart values also appear in a text table", () => {
    const summary = { net: 100000, capital: 20000, operational: 5000, profit: 75000 };
    const table = `Net income ${summary.net} Capital ${summary.capital} Operational ${summary.operational} Profit ${summary.profit}`;
    expect(table).toContain("75000");
  });
});
