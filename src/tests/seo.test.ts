// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const reval = vi.hoisted(() => ({ tag: vi.fn() }));
vi.mock("next/cache", () => ({ revalidateTag: reval.tag }));
vi.mock("next/font/local", () => ({ default: () => ({ variable: "" }) }));
vi.mock("next/font/google", () => ({ Cormorant_Garamond: () => ({ variable: "" }) }));
const spy = vi.hoisted(() => ({ tse: vi.fn() }));
vi.mock("node:crypto", async (orig) => {
  const actual = await orig<typeof import("node:crypto")>();
  spy.tse.mockImplementation(actual.timingSafeEqual);
  return { ...actual, default: actual, timingSafeEqual: spy.tse };
});

import { POST, GET, PUT, DELETE, PATCH } from "@/app/api/revalidate/route";
import { isAllowedPath, secretMatches } from "@/lib/api/proxy-guard";
import { middleware } from "@/middleware";
import { absoluteUrl, siteUrl } from "@/lib/seo";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import OpengraphImage, { alt, contentType, size } from "@/app/opengraph-image";
import { generateMetadata as landingMeta } from "@/app/(public)/page";
import { generateMetadata as shopMeta } from "@/app/(public)/shop/(list)/page";
import { generateMetadata as productMeta } from "@/app/(public)/shop/[slug]/page";
import ShopPage from "@/app/(public)/shop/(list)/page";
import ProductPage from "@/app/(public)/shop/[slug]/page";
import LandingPage from "@/app/(public)/page";
import PublicLayout from "@/app/(public)/layout";
import { generateMetadata as rootMetaFn } from "@/app/layout";
import { id } from "@/content/id";
import { installPublicApi, products } from "./fixtures/public-api";
import { publicDetail } from "./fixtures/products";

const SECRET = "test-reval-secret";
const SITE = "https://shop.example";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", SITE);
  vi.stubEnv("REVALIDATE_SECRET", SECRET);
  reval.tag.mockClear();
  spy.tse.mockClear();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const post = (headers: Record<string, string> = {}, body?: string, method = "POST") =>
  new NextRequest(`${SITE}/api/revalidate`, { method, headers, body });

describe("POST /api/revalidate", () => {
  it("TC-REV-01 a valid secret revalidates both tags", async () => {
    const res = await POST(post({ "x-revalidate-secret": SECRET }, "{}"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { revalidated: ["catalog", "content"] } });
    expect(reval.tag.mock.calls.map((c) => c[0])).toEqual(["catalog", "content"]);
  });

  it("TC-REV-02 a wrong or missing secret gives 401 and revalidates nothing", async () => {
    for (const value of [undefined, "", "wrong", `${SECRET.slice(0, -1)}x`, `${SECRET}extra`]) {
      const res = await POST(post(value === undefined ? {} : { "x-revalidate-secret": value } as Record<string, string>));
      expect(res.status, String(value)).toBe(401);
      expect((await res.json()).error).toMatchObject({ code: "unauthorized" });
    }
    expect(reval.tag).not.toHaveBeenCalled();
  });

  it("TC-REV-03 without a server secret it fails closed with 503", async () => {
    for (const env of ["", undefined]) {
      if (env === undefined) delete process.env.REVALIDATE_SECRET;
      else vi.stubEnv("REVALIDATE_SECRET", env);
      for (const h of [{ "x-revalidate-secret": "" }, { "x-revalidate-secret": "anything" }, {}] as Record<string, string>[]) {
        expect((await POST(post(h))).status).toBe(503);
      }
    }
    expect(reval.tag).not.toHaveBeenCalled();
  });

  it("TC-REV-04 compares with timingSafeEqual on equal-length buffers", () => {
    expect(secretMatches("abc", "abc")).toBe(true);
    expect(secretMatches("abc", "abd")).toBe(false);
    expect(spy.tse).toHaveBeenCalledTimes(2);
    spy.tse.mockClear();
    expect(secretMatches("abc", "abcd")).toBe(false);
    expect(spy.tse).not.toHaveBeenCalled(); // only a length difference returns early
  });

  it("TC-REV-05 other methods give 405 and the body is never read", async () => {
    for (const h of [GET, PUT, PATCH, DELETE]) {
      const res = h();
      expect(res.status).toBe(405);
      expect(res.headers.get("allow")).toBe("POST");
    }
    const req = post({ "x-revalidate-secret": SECRET }, "{not json");
    const json = vi.spyOn(req, "json");
    expect((await POST(req)).status).toBe(200);
    expect(json).not.toHaveBeenCalled();
    expect((await POST(post({ "x-revalidate-secret": SECRET }, "x".repeat(1_000_000)))).status).toBe(200);
    expect((await POST(post({ "x-revalidate-secret": "no" }, "x".repeat(1_000_000)))).status).toBe(401);
  });

  it("TC-REV-06 the secret never appears in an answer or a log", async () => {
    const logs = [vi.spyOn(console, "log"), vi.spyOn(console, "error"), vi.spyOn(console, "warn")];
    const out: string[] = [];
    for (const h of [{ "x-revalidate-secret": SECRET }, { "x-revalidate-secret": "wrong-value" }, {}] as Record<string, string>[]) {
      const res = await POST(post(h));
      out.push(await res.text(), JSON.stringify(Array.from(res.headers.entries())));
    }
    expect(out.join("\n")).not.toContain(SECRET);
    expect(out.join("\n")).not.toContain("wrong-value");
    for (const l of logs) expect(l).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("TC-REV-07 the middleware makes no refresh call for it", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubEnv("INTERNAL_KEY", "test-internal-key");
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);
    const cookie = { cookie: "hl_rt=rt-1" }; // refresh cookie, no access cookie
    await middleware(new NextRequest(`${SITE}/dashboard`, { headers: cookie }));
    expect(fetchMock).toHaveBeenCalledTimes(1); // control: another path does try to refresh
    fetchMock.mockClear();
    await middleware(new NextRequest(`${SITE}/api/revalidate`, { method: "POST", headers: cookie }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(isAllowedPath("revalidate")).toBe(false); // the proxy would not forward it either
  });
});

describe("siteUrl", () => {
  it("TC-MET-04 gives an origin: no double slash, no path, a safe fallback", () => {
    const cases: [string | undefined, string][] = [
      ["https://shop.example/", "https://shop.example"],
      ["https://shop.example/some/path/", "https://shop.example"],
      ["http://shop.example", "http://shop.example"],
      ["not a url", "http://localhost:3000"],
      ["", "http://localhost:3000"],
      [undefined, "http://localhost:3000"],
    ];
    for (const [env, out] of cases) {
      if (env === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
      else vi.stubEnv("NEXT_PUBLIC_SITE_URL", env);
      expect(siteUrl()).toBe(out);
      expect(absoluteUrl("/x")).toBe(`${out}/x`);
      expect(absoluteUrl("x")).toBe(`${out}/x`);
    }
  });
});

describe("sitemap", () => {
  it("TC-MAP-01 lists the static pages and every product, absolute", async () => {
    installPublicApi({ list: products(2) });
    expect((await sitemap()).map((e) => e.url)).toEqual([`${SITE}/`, `${SITE}/shop`, `${SITE}/shop/prod-0`, `${SITE}/shop/prod-1`]);
  });

  it("TC-MAP-02 pages 100 at a time and lists each product once", async () => {
    const all = products(230);
    const calls: { path: string; search: string }[] = [];
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubGlobal("fetch", vi.fn(async (input: string) => {
      const u = new URL(input);
      calls.push({ path: u.pathname, search: u.search });
      const off = Number(u.searchParams.get("offset")), lim = Number(u.searchParams.get("limit"));
      return new Response(JSON.stringify({ data: all.slice(off, off + lim), meta: { total: 230, limit: lim, offset: off } }), { status: 200 });
    }));
    const urls = (await sitemap()).map((e) => e.url).filter((u) => u.includes("/shop/"));
    expect(calls.map((c) => new URLSearchParams(c.search).get("offset"))).toEqual(["0", "100", "200"]);
    expect(urls).toHaveLength(230);
    expect(new Set(urls).size).toBe(230);
  });

  it("TC-MAP-03 a failing second page keeps what it has and does not throw", async () => {
    let n = 0;
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubGlobal("fetch", vi.fn(async () => {
      n += 1;
      if (n === 2) return new Response("{}", { status: 500 });
      return new Response(JSON.stringify({ data: products(100), meta: { total: 230, limit: 100, offset: 0 } }), { status: 200 });
    }));
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toHaveLength(2 + 100);
    expect(urls.slice(0, 2)).toEqual([`${SITE}/`, `${SITE}/shop`]);
  });

  it("TC-MAP-03 with no backend at all it lists only the static pages", async () => {
    installPublicApi({ list: 500 });
    expect((await sitemap()).map((e) => e.url)).toEqual([`${SITE}/`, `${SITE}/shop`]);
  });

  it("TC-MAP-04 has no private paths and encodes slugs", async () => {
    installPublicApi({ list: products(1, () => ({ slug: "a b" })) });
    const urls = (await sitemap()).map((e) => e.url);
    expect(urls).toContain(`${SITE}/shop/a%20b`);
    expect(urls.filter((u) => /\/(admin|account|api|login|dashboard)/.test(u))).toEqual([]);
  });

  it("TC-MAP-05 lists sold-out products and only calls the public list", async () => {
    const { calls } = installPublicApi({ list: products(2, (i) => (i === 1 ? { is_sold_out: true, remaining: 0 } : {})) });
    expect((await sitemap()).map((e) => e.url)).toContain(`${SITE}/shop/prod-1`);
    expect(calls.every((c) => c.path === "/products")).toBe(true);
  });
});

describe("metadata", () => {
  const rootMeta = () => rootMetaFn();
  it("TC-MET-01 landing has a title, Indonesian description, canonical, Open Graph and Twitter card", () => {
    const landing = landingMeta();
    expect(landing.title).toEqual({ absolute: id.landing.pageTitle });
    expect(landing.description).toBe(id.landing.metaDescription);
    expect(landing.alternates?.canonical).toBe(`${SITE}/`);
    expect(landing.openGraph).toMatchObject({ title: id.landing.pageTitle, description: id.landing.metaDescription, url: `${SITE}/`, locale: "id_ID" });
    expect(landing.twitter).toMatchObject({ card: "summary_large_image" });
    expect(landing.openGraph).toMatchObject({ images: [`${SITE}/opengraph-image`] });
    expect(rootMeta().metadataBase?.href).toBe(`${SITE}/`);
  });

  it("TC-MET-02 a product uses its name, short description, image and canonical", async () => {
    installPublicApi({ detail: { claret: publicDetail("claret"), bare: publicDetail("bare", { primary_image: null, images: [] }) } });
    const m = await productMeta({ params: Promise.resolve({ slug: "claret" }) });
    expect(m.title).toBe("CLARET");
    expect(m.description).toBe("Kotak kado hangat");
    expect(m.alternates?.canonical).toBe(`${SITE}/shop/claret`);
    expect(m.openGraph).toMatchObject({ images: ["https://storage.test/p-1.jpg"] });
    const bare = await productMeta({ params: Promise.resolve({ slug: "bare" }) });
    expect(bare.openGraph).toMatchObject({ images: [`${SITE}/opengraph-image`] }); // the default card
    expect(bare.twitter).toMatchObject({ images: [`${SITE}/opengraph-image`] });
    const missing = await productMeta({ params: Promise.resolve({ slug: "nope" }) });
    expect(missing).toMatchObject({ title: id.pdp.notFoundTitle, robots: { index: false } });
    installPublicApi({ detail: { boom: 500 as never } });
    expect(await productMeta({ params: Promise.resolve({ slug: "boom" }) })).toMatchObject({ robots: { index: false } });
  });

  it("TC-MET-03 shop: plain and paged are indexable, filtered and searched are noindex with canonical /shop", async () => {
    const m = (sp: Record<string, string>) => shopMeta({ searchParams: Promise.resolve(sp) });
    expect((await m({})).alternates?.canonical).toBe(`${SITE}/shop`);
    expect((await m({})).robots).toBeUndefined();
    expect((await m({ page: "2" })).alternates?.canonical).toBe(`${SITE}/shop?page=2`);
    expect((await m({ page: "2" })).robots).toBeUndefined();
    for (const sp of [{ type: "hamper" }, { tag: "sale", page: "2" }, { q: "a", page: "3" }, { sort: "price" }, { available: "1" }] as Record<string, string>[]) {
      expect((await m(sp)).robots).toEqual({ index: false, follow: true });
      expect((await m(sp)).alternates?.canonical).toBe(`${SITE}/shop`);
    }
    expect((await m({ type: "bogus", page: "abc" })).robots).toBeUndefined(); // bad values are just defaults
  });

  it("TC-MET-05 the public titles and descriptions are Indonesian; the root keeps its own", async () => {
    expect((await shopMeta({ searchParams: Promise.resolve({}) })).title).toBe("Belanja");
    expect((await shopMeta({ searchParams: Promise.resolve({}) })).description).toBe(id.shop.metaDescription);
    expect(String((rootMeta().title as { default: string }).default)).toBeTruthy();
  });

  it("TC-MET-06 a name with quotes and angle brackets stays a plain string", async () => {
    installPublicApi({ detail: { x: publicDetail("x", { name: 'A "B" <i>', short_description: null, description: null }) } });
    const m = await productMeta({ params: Promise.resolve({ slug: "x" }) });
    expect(m.title).toBe('A "B" <i>');
    expect(m.description).toBe(id.pdp.metaFallback);
  });
});

describe("robots and social image", () => {
  it("TC-ROB-01 allows the site, blocks private areas, names the sitemap", () => {
    const r = robots();
    expect(r.rules).toMatchObject({ userAgent: "*", allow: "/" });
    expect((r.rules as { disallow: string[] }).disallow).toEqual(
      ["/admin", "/account", "/api", "/login", "/register", "/forgot-password", "/reset-password", "/dashboard", "/orders"]
    );
    expect(r.sitemap).toBe(`${SITE}/sitemap.xml`);
  });

  it("TC-OG-01 the default image is a 1200 by 630 PNG and needs no backend", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const res = OpengraphImage();
    expect(res.headers.get("content-type")).toBe("image/png");
    const bytes = new DataView(await res.arrayBuffer());
    expect(bytes.getUint32(0)).toBe(0x89504e47);
    expect([bytes.getUint32(16), bytes.getUint32(20)]).toEqual([1200, 630]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("TC-OG-02 exports size, type and alt", () => {
    expect(size).toEqual({ width: 1200, height: 630 });
    expect(contentType).toBe("image/png");
    expect(alt.length).toBeGreaterThan(5);
  });
});

describe("cache tags", () => {
  it("TC-TAG-01 every public call has revalidate 60 and a tag", async () => {
    const { calls } = installPublicApi({ list: products(3), banners: [], tags: { featured: products(1) }, detail: { claret: publicDetail("claret") } });
    await LandingPage();
    await ShopPage({ searchParams: Promise.resolve({}) });
    await ProductPage({ params: Promise.resolve({ slug: "claret" }) });
    await PublicLayout({ children: null });
    await sitemap();
    const paths = new Set(calls.map((c) => c.path.replace(/\/claret$/, "/:slug")));
    expect(Array.from(paths).sort()).toEqual(["/banners", "/products", "/products/:slug", "/store"]);
    for (const c of calls) {
      expect(c.init.next?.revalidate, c.path).toBe(60);
      expect(c.init.next?.tags?.[0], c.path).toMatch(/^(catalog|content)$/);
    }
  });
});
