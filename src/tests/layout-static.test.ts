// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const APP = join(__dirname, "../app");
const layout = readFileSync(join(APP, "layout.tsx"), "utf8");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

describe("root layout", () => {
  it("TC-FNT-01 declares the display font", () => {
    expect(layout).toMatch(/Cormorant_Garamond\(\{[\s\S]*weight: \["500", "600"\][\s\S]*variable: "--font-display"[\s\S]*display: "swap"[\s\S]*preload: false/);
    expect(layout).toContain("${display.variable}");
    expect(layout).toContain('lang="id"');
  });

  it("TC-THM-06 puts the theme script first in <head> and stays static", () => {
    const head = layout.indexOf("<head>");
    const script = layout.indexOf("__html: themeScript");
    const body = layout.indexOf("<body");
    expect(head).toBeGreaterThan(-1);
    expect(script).toBeGreaterThan(head);
    expect(script).toBeLessThan(body);
    expect(layout).not.toMatch(/next\/headers/);
  });

  it("TC-THM-06 no public page reads cookies or headers", () => {
    const pub = join(APP, "(public)");
    if (!existsSync(pub)) return;
    const bad = files(pub).filter((f) => /next\/headers|cookies\(\)|headers\(\)/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});
