// @vitest-environment node
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const SRC = join(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === "tests" ? [] : sourceFiles(p);
    return /\.(ts|tsx)$/.test(name) ? [p] : [];
  });
}

const files = sourceFiles(SRC).map((p) => ({ p, text: readFileSync(p, "utf8") }));

describe("removed admin routes (T4.5)", () => {
  it("TC-NAV-01 no link points at /admin/bundles", () => {
    expect(files.filter((f) => f.text.includes("/admin/bundles")).map((f) => f.p)).toEqual([]);
  });

  it("TC-NAV-01 the admin sidebar, mobile menu and overview link to /admin/products", () => {
    for (const rel of ["components/layout/Sidebar.tsx", "components/layout/MobileNav.tsx", "app/(dashboard)/admin/page.tsx"]) {
      expect(readFileSync(join(SRC, rel), "utf8")).toContain("/admin/products");
    }
  });

  it("TC-OLD-01 the old bundle admin files are gone", () => {
    for (const rel of [
      "components/admin/AdminBundlesClient.tsx",
      "components/admin/BundleForm.tsx",
      "components/admin/BundleMediaManager.tsx",
      "app/(dashboard)/admin/bundles/page.tsx",
    ]) {
      expect(existsSync(join(SRC, rel)), rel).toBe(false);
    }
  });

  it("TC-OLD-02 nothing still imports the deleted components", () => {
    expect(files.filter((f) => /AdminBundlesClient|BundleForm|BundleMediaManager/.test(f.text)).map((f) => f.p)).toEqual([]);
  });

  it("TC-NAV-02 no link points at /admin/company and the menus link to /admin/content", () => {
    // The old API path /admin/company-profile is a different thing and may still appear.
    expect(files.filter((f) => /\/admin\/company(?![-\w])/.test(f.text)).map((f) => f.p)).toEqual([]);
    for (const rel of ["components/layout/Sidebar.tsx", "components/layout/MobileNav.tsx", "app/(dashboard)/admin/page.tsx"]) {
      expect(readFileSync(join(SRC, rel), "utf8")).toContain("/admin/content");
    }
  });

  it("TC-OLD-03 the old company admin files are gone and nothing imports them", () => {
    for (const rel of ["components/admin/AdminCompanyClient.tsx", "app/(dashboard)/admin/company/page.tsx"]) {
      expect(existsSync(join(SRC, rel)), rel).toBe(false);
    }
    expect(files.filter((f) => f.text.includes("AdminCompanyClient")).map((f) => f.p)).toEqual([]);
  });
});

describe("removed buyer catalog (T5.4)", () => {
  it("TC-OLD-01 the old catalog folders are gone", () => {
    expect(existsSync(join(SRC, "app/(dashboard)/catalog"))).toBe(false);
    expect(existsSync(join(SRC, "components/catalog"))).toBe(false);
    expect(files.filter((f) => f.text.includes("components/catalog")).map((f) => f.p)).toEqual([]);
  });

  it("TC-OLD-02 no link points at /catalog and the buyer menus link to /shop", () => {
    // `/api/catalog/...` is the backend path, not a page.
    expect(files.filter((f) => /(?<!api)\/catalog\b/.test(f.text)).map((f) => f.p)).toEqual([]);
    for (const rel of ["components/layout/Sidebar.tsx", "components/layout/MobileNav.tsx"]) {
      expect(readFileSync(join(SRC, rel), "utf8")).toMatch(/title: "Belanja",\s+href: "\/shop"/);
    }
  });

  it("TC-OLD-02 each kept hook still has an importer, and the removed one is gone", () => {
    for (const hook of ["useItems", "useBundles"]) {
      expect(files.some((f) => !f.p.includes(`hooks/${hook}`) && f.text.includes(`hooks/${hook}`)), hook).toBe(true);
    }
    expect(existsSync(join(SRC, "hooks/useBundleMedia.ts"))).toBe(false);
  });
});
