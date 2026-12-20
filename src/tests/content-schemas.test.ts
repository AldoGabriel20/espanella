import { describe, it, expect } from "vitest";
import {
  BannerSchema,
  StoreSchema,
  activeBody,
  bannerBody,
  bannerFormSchema,
  emptyBannerForm,
  formFromBanner,
  formFromStore,
  fromApiDate,
  isValidCtaUrl,
  scheduleText,
  storeBody,
  storeFormSchema,
  toApiDate,
} from "@/features/content/schemas";
import { banner, store } from "./fixtures/products";

describe("dates", () => {
  it("TC-BAN-03 turns a datetime-local value into RFC 3339 with +07:00", () => {
    expect(toApiDate("2026-12-20T00:00")).toBe("2026-12-20T00:00:00+07:00");
    expect(toApiDate("2026-12-31T23:59")).toBe("2026-12-31T23:59:00+07:00");
    expect(toApiDate("")).toBeNull();
    expect(toApiDate("  ")).toBeNull();
  });

  it("shows an API time in Jakarta time, whatever the server offset", () => {
    expect(fromApiDate("2026-12-20T00:00:00+07:00")).toBe("2026-12-20T00:00");
    expect(fromApiDate("2026-12-19T17:00:00Z")).toBe("2026-12-20T00:00");
    expect(fromApiDate("2026-12-31T23:59:00+07:00")).toBe("2026-12-31T23:59");
    expect(fromApiDate(null)).toBe("");
    expect(fromApiDate("not a date")).toBe("");
  });

  it("round-trips", () => {
    expect(toApiDate(fromApiDate("2026-06-01T08:30:00+07:00"))).toBe("2026-06-01T08:30:00+07:00");
  });

  it("TC-BAN-01 describes the schedule", () => {
    expect(scheduleText({ starts_at: null, ends_at: null })).toBe("Always");
    expect(scheduleText({ starts_at: "2026-12-20T00:00:00+07:00", ends_at: null })).toBe("From 20 Dec 2026");
    expect(scheduleText({ starts_at: null, ends_at: "2026-12-31T23:59:00+07:00" })).toBe("Until 31 Dec 2026");
    expect(scheduleText({ starts_at: "2026-12-20T00:00:00+07:00", ends_at: "2026-12-31T23:59:00+07:00" })).toBe("20 Dec 2026 to 31 Dec 2026");
  });
});

describe("banner form", () => {
  const parse = (over: Record<string, unknown>) => bannerFormSchema.safeParse({ ...emptyBannerForm, title: "Christmas", ...over });
  const paths = (r: ReturnType<typeof parse>) => (r.success ? [] : r.error.issues.map((i) => i.path.join(".")));

  it.each(["", "/shop", "/shop?x=1", "https://shop.example/a"])("TC-BAN-04 accepts CTA URL %j", (cta_url) => {
    expect(isValidCtaUrl(cta_url)).toBe(true);
    expect(parse({ cta_url }).success).toBe(true);
  });

  it.each(["http://evil.example", "javascript:alert(1)", "//evil.example", "/\\evil.example", "shop", "ftp://x", " https://x"])(
    "TC-BAN-04 rejects CTA URL %j",
    (cta_url) => {
      expect(isValidCtaUrl(cta_url)).toBe(false);
    }
  );

  it("TC-BAN-04 requires a title and limits lengths", () => {
    expect(paths(parse({ title: " " }))).toContain("title");
    expect(paths(parse({ title: "x".repeat(201) }))).toContain("title");
    expect(paths(parse({ cta_url: "javascript:alert(1)" }))).toContain("cta_url");
  });

  it("TC-BAN-04 rejects an end before the start and a bad date", () => {
    expect(paths(parse({ starts_at: "2026-12-31T00:00", ends_at: "2026-12-20T00:00" }))).toContain("ends_at");
    expect(paths(parse({ starts_at: "2026-12-20T00:00", ends_at: "2026-12-20T00:00" }))).toContain("ends_at");
    expect(paths(parse({ starts_at: "tomorrow" }))).toContain("starts_at");
    expect(parse({ starts_at: "2026-12-20T00:00", ends_at: "2026-12-31T23:59" }).success).toBe(true);
    expect(parse({ ends_at: "2026-12-31T23:59" }).success).toBe(true);
  });

  it("TC-BAN-03 builds the full body", () => {
    const v = bannerFormSchema.parse({ title: " Christmas ", subtitle: "", cta_label: "Shop now", cta_url: "/shop", is_active: true, starts_at: "2026-12-20T00:00", ends_at: "2026-12-31T23:59" });
    expect(bannerBody(v)).toEqual({
      title: "Christmas", subtitle: null, cta_label: "Shop now", cta_url: "/shop", is_active: true,
      starts_at: "2026-12-20T00:00:00+07:00", ends_at: "2026-12-31T23:59:00+07:00",
    });
  });

  it("TC-BAN-02 builds the full body for the switch", () => {
    const b = BannerSchema.parse(banner("ban-1", { starts_at: "2026-12-20T00:00:00+07:00", ends_at: "2026-12-31T23:59:00+07:00" }));
    expect(activeBody(b, false)).toEqual({
      title: "Banner ban-1", subtitle: "Sub", cta_label: "Shop now", cta_url: "/shop", is_active: false,
      starts_at: "2026-12-20T00:00:00+07:00", ends_at: "2026-12-31T23:59:00+07:00",
    });
    expect(bannerFormSchema.safeParse(formFromBanner(b)).success).toBe(true);
  });
});

describe("store form", () => {
  it("TC-STO-01 parses the Go shape, with null fields and no bank fields on the public view", () => {
    const s = StoreSchema.parse(store);
    expect(s.tiktok).toBeNull();
    const { bank_name, bank_account, account_name, ...pub } = store;
    void bank_name; void bank_account; void account_name;
    expect(StoreSchema.parse(pub).bank_name).toBeNull();
  });

  it("TC-STO-02/04 sends every field and null for empty optional ones", () => {
    const v = storeFormSchema.parse({ ...formFromStore(StoreSchema.parse(store)), instagram: "", tagline: "" });
    const body = storeBody(v);
    expect(Object.keys(body)).toHaveLength(15);
    expect(body).toMatchObject({ store_name: "Hachi & Lota", tagline: "", about: "About us", instagram: null, tiktok: null, bank_account: "1234567890" });
  });

  it("TC-STO-03 validates", () => {
    const base = formFromStore(StoreSchema.parse(store));
    const paths = (over: object) => {
      const r = storeFormSchema.safeParse({ ...base, ...over });
      return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
    };
    expect(paths({ store_name: " " })).toContain("store_name");
    expect(paths({ email: "not-an-email" })).toContain("email");
    expect(paths({ email: "" })).toEqual([]);
    expect(paths({ tagline: "x".repeat(201) })).toContain("tagline");
    expect(paths({ bank_account: "1".repeat(51) })).toContain("bank_account");
  });
});
