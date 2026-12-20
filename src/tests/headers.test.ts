import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("security headers", () => {
  it("TC-HD-01 CSP has no unsafe-eval", () => {
    const src = readFileSync("next.config.mjs", "utf8");
    expect(src).toContain("Content-Security-Policy");
    expect(src).not.toContain("unsafe-eval");
    expect(src).toContain("frame-ancestors 'none'");
  });
});
