import { describe, expect, it } from "vitest";
import { isAllowedPath, sameOrigin } from "@/lib/api/proxy-guard";
import { safeNext } from "@/features/auth/redirect";
import { NextRequest } from "next/server";

describe("abuse pack web", () => {
  it("S-23 rejects path tricks", () => {
    expect(isAllowedPath("orders/..")).toBe(false);
    expect(isAllowedPath("orders/%2e%2e/x")).toBe(false);
  });

  it("S-24 rejects a wrong Origin on write", () => {
    const req = new NextRequest("https://shop.example/api/orders", {
      method: "POST",
      headers: { origin: "https://evil.example" },
    });
    expect(sameOrigin(req)).toBe(false);
  });

  it("S-25 ignores //evil.com", () => {
    expect(safeNext("//evil.com")).toBeNull();
  });
});
