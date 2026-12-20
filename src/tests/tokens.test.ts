// @vitest-environment node
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import config from "../../tailwind.config";

const css = readFileSync(join(__dirname, "../app/globals.css"), "utf8");

/** Variables declared in the first rule that starts with `selector {`. */
function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) return {};
  const end = css.indexOf("}", start);
  const out: Record<string, string> = {};
  for (const m of Array.from(css.slice(start, end).matchAll(/--([a-z0-9-]+):\s*([^;]+);/g))) out[m[1]] = m[2].trim();
  return out;
}

const light = block(":root");
const dark = { ...light, ...block(".dark") };

function rgb(hsl: string): [number, number, number] {
  const [h, s, l] = hsl.split(/\s+/).map((v) => parseFloat(v));
  const S = s / 100;
  const L = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number) => L - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

function luminance(hsl: string): number {
  const [r, g, b] = rgb(hsl).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function contrastRgb(fg: [number, number, number], bg: [number, number, number]): number {
  const lum = (c: [number, number, number]) => {
    const [r, g, b] = c.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Accent text on an 8% accent wash over the page. Matches the sale tag. */
function saleTagContrast(theme: Record<string, string>): number {
  const fg = rgb(theme.accent);
  const page = rgb(theme.background);
  const wash = fg.map((c, i) => 0.08 * c + 0.92 * page[i]) as [number, number, number];
  return contrastRgb(fg, wash);
}

const TEXT_PAIRS: [string, string][] = [
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["foreground", "card"],
  ["muted-foreground", "muted"],
  ["muted-foreground", "background"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["accent-foreground", "accent"],
  ["destructive-foreground", "destructive"],
  ["gold-text", "background"],
  ["gold-text", "gold-light"],
  ["gold-foreground", "gold"],
  ["destructive", "background"],
  ["success", "background"],
  ["warning", "background"],
  ["info", "background"],
  ["sidebar-foreground", "sidebar"],
];

describe("tokens: contrast (file 06 section 3)", () => {
  it.each(TEXT_PAIRS)("TC-TOK-01 light %s on %s is at least 4.5:1", (fg, bg) => {
    expect(contrast(light[fg], light[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each([...TEXT_PAIRS, ["gold", "background"] as [string, string]])("TC-TOK-02 dark %s on %s is at least 4.5:1", (fg, bg) => {
    expect(contrast(dark[fg], dark[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it("TC-FIX-01 sale tag accent on its 8% wash is at least 4.5:1 in both themes", () => {
    expect(saleTagContrast(light)).toBeGreaterThanOrEqual(4.5);
    expect(saleTagContrast(dark)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ["input", "background"],
    ["input", "card"],
    ["ring", "background"],
  ])("TC-TOK-03 light %s on %s is at least 3:1", (fg, bg) => {
    expect(contrast(light[fg], light[bg])).toBeGreaterThanOrEqual(3);
  });

  it.each([
    ["input", "background"],
    ["input", "card"],
    ["ring", "background"],
  ])("TC-TOK-03 dark %s on %s is at least 3:1", (fg, bg) => {
    expect(contrast(dark[fg], dark[bg])).toBeGreaterThanOrEqual(3);
  });
});

const NAMES = [
  "background", "card", "foreground", "muted", "muted-foreground", "secondary", "primary", "primary-foreground", "accent", "accent-foreground",
  "gold", "gold-text", "gold-light", "cream", "border", "input", "ring", "destructive", "success", "warning", "info", "sidebar",
];

describe("tokens: completeness and config", () => {
  it.each(NAMES)("TC-TOK-04 --%s exists in both themes", (name) => {
    expect(block(":root")[name], `light ${name}`).toBeTruthy();
    expect(block(".dark")[name], `dark ${name}`).toBeTruthy();
  });

  it("TC-TOK-04 keeps the old brand tokens", () => {
    for (const n of ["forest", "brick", "cream", "brick-light", "forest-light"]) expect(light[n], n).toBeTruthy();
  });

  it("TC-TOK-04 uses the exact file 06 values for the changed tokens", () => {
    expect(light["muted-foreground"]).toBe("20 15% 38%");
    expect(light.input).toBe("25 10% 55%");
    expect(light["gold-text"]).toBe("40 80% 27%");
    expect(dark.primary).toBe("18 40% 58%");
    expect(dark["muted-foreground"]).toBe("20 10% 62%");
  });

  it("TC-TOK-05 Tailwind config", () => {
    const ext = config.theme?.extend as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(ext.colors.success.DEFAULT).toBe("hsl(var(--success))");
    expect(ext.colors.warning.DEFAULT).toBe("hsl(var(--warning))");
    expect(ext.colors.info.DEFAULT).toBe("hsl(var(--info))");
    expect(ext.colors.gold.text).toBe("hsl(var(--gold-text))");
    expect(ext.borderRadius).toMatchObject({ sm: "6px", md: "10px", lg: "14px", xl: "24px" });
    expect(Object.keys(ext.boxShadow)).toEqual(expect.arrayContaining(["sm", "md", "lg"]));
    expect(ext.fontFamily.display[0]).toBe("var(--font-display)");
    const container = config.theme?.container as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(container.center).toBe(true);
    expect(container.padding).toMatchObject({ DEFAULT: "1rem", md: "1.5rem", lg: "2rem" });
    expect(container.screens["2xl"]).toBe("1200px");
    expect(config.content).toContain("./src/features/**/*.{js,ts,jsx,tsx,mdx}");
  });

  it("TC-TOK-07 admin headings keep Geist, buyer headings use the display font", () => {
    expect(css).toMatch(/\[data-area="admin"\][^{]*:is\(h1,\s*h2,\s*h3,\s*h4,\s*h5,\s*h6\)\s*\{[^}]*font-family:\s*var\(--font-geist-sans\)/);
    expect(css).toMatch(/h1, h2, h3, h4, h5, h6 \{\s*@apply font-display/);
  });
});
