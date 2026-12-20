import { describe, it, expect, afterEach } from "vitest";
import { themeScript } from "@/components/theme/theme-script";

function run({ cookie, osDark, noMatchMedia }: { cookie?: string; osDark?: boolean; noMatchMedia?: boolean }) {
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
  document.cookie = "hl_theme=; max-age=0; path=/";
  if (cookie !== undefined) document.cookie = `hl_theme=${cookie}; path=/`;
  const original = window.matchMedia;
  // @ts-expect-error test stub
  window.matchMedia = noMatchMedia ? undefined : () => ({ matches: !!osDark });
  try {
    new Function(themeScript)();
  } finally {
    window.matchMedia = original;
  }
  return { dark: document.documentElement.classList.contains("dark"), scheme: document.documentElement.style.colorScheme };
}

afterEach(() => {
  document.cookie = "hl_theme=; max-age=0; path=/";
  document.documentElement.className = "";
});

describe("theme script (TC-THM-05)", () => {
  it("cookie dark wins over a light OS", () => {
    expect(run({ cookie: "dark", osDark: false })).toEqual({ dark: true, scheme: "dark" });
  });
  it("cookie light wins over a dark OS", () => {
    expect(run({ cookie: "light", osDark: true })).toEqual({ dark: false, scheme: "light" });
  });
  it("no cookie follows a dark OS", () => {
    expect(run({ osDark: true })).toEqual({ dark: true, scheme: "dark" });
  });
  it("no cookie follows a light OS", () => {
    expect(run({ osDark: false })).toEqual({ dark: false, scheme: "light" });
  });
  it("cookie system follows the OS", () => {
    expect(run({ cookie: "system", osDark: true }).dark).toBe(true);
  });
  it("an invalid cookie acts like system", () => {
    expect(run({ cookie: "weird", osDark: true }).dark).toBe(true);
    expect(run({ cookie: "weird", osDark: false }).dark).toBe(false);
  });
  it("never throws without matchMedia", () => {
    expect(() => run({ cookie: "dark", noMatchMedia: true })).not.toThrow();
    expect(run({ cookie: "dark", noMatchMedia: true }).dark).toBe(true);
    expect(run({ noMatchMedia: true }).dark).toBe(false);
  });
});
