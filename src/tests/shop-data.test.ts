// @vitest-environment node
import { describe, it, expect, afterEach } from "vitest";
import { vi } from "vitest";
import { getBanners, getProduct, getStore, listProducts, productQueryString, publicFetch } from "@/features/shop/api";
import { PublicBannerSchema, PublicDetailSchema, PublicProductSchema, PublicStoreSchema } from "@/features/shop/schemas";
import { whatsappDigits, whatsappUrl, safeHttpsUrl, profileUrl } from "@/features/shop/whatsapp";
import { z } from "zod";
import { installPublicApi, products } from "./fixtures/public-api";
import { json } from "./fixtures/fake-api";
import { publicBanner, publicDetail, publicProduct, publicStore } from "./fixtures/products";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("schemas (TC-DAT-01)", () => {
  it("parses the Go shapes with null fields", () => {
    const p = PublicProductSchema.parse(publicProduct("a", { primary_image: null, sale_price: null, sales_quota: null, remaining: null, short_description: null, tags: null }));
    expect(p.primary_image).toBeNull();
    expect(p.tags).toEqual([]);
    const d = PublicDetailSchema.parse({ ...publicDetail("a"), images: null, videos: null, components: null, description: null });
    expect(d.images).toEqual([]);
    expect(d.components).toEqual([]);
    expect(PublicBannerSchema.parse(publicBanner("1", { subtitle: null, cta_label: null, cta_url: null, image_url: null })).image_url).toBeNull();
    expect(PublicStoreSchema.parse({ store_name: "X", tagline: "", about: "" }).email).toBeNull();
  });

  it("rejects a wrong type and ignores extra fields", () => {
    expect(() => PublicProductSchema.parse(publicProduct("a", { price: "150000" }))).toThrow();
    expect(() => PublicProductSchema.parse(publicProduct("a", { type: "bundle" }))).toThrow();
    const p = PublicProductSchema.parse({ ...publicProduct("a"), cost: 99, stock_qty: 5 }) as Record<string, unknown>;
    expect(p.cost).toBeUndefined();
    expect(p.stock_qty).toBeUndefined();
  });

  it("TC-DAT-03 keeps no cost, stock or bank values", () => {
    const store = PublicStoreSchema.parse({ ...publicStore, bank_name: "BCA", bank_account: "9876543210", account_name: "X" }) as Record<string, unknown>;
    expect(JSON.stringify(store)).not.toMatch(/BCA|9876543210/);
    const d = PublicDetailSchema.parse({ ...publicDetail("a"), unit_cost: 5, stock_qty: 9, racks: ["A"] }) as Record<string, unknown>;
    expect(Object.keys(d)).not.toEqual(expect.arrayContaining(["unit_cost", "stock_qty", "racks"]));
  });
});

describe("publicFetch (TC-DAT-02)", () => {
  it("calls the public route with the internal key, no cookie, and the cache settings", async () => {
    const { calls } = installPublicApi();
    await getStore();
    const [c] = calls;
    expect(c.path).toBe("/store");
    const h = new Headers(c.init.headers);
    expect(h.get("x-internal-key")).toBe("test-internal-key");
    expect(h.has("authorization")).toBe(false);
    expect(h.has("cookie")).toBe(false);
    expect(c.init.next).toEqual({ revalidate: 60, tags: ["content"] });
    expect(c.init.cache).toBeUndefined();
  });

  it.each([
    ["a 500", json({}, 500)],
    ["a 404", json({}, 404)],
    ["a redirect", new Response(null, { status: 302, headers: { location: "http://evil.example" } })],
    ["bad JSON", new Response("<html>", { status: 200 })],
    ["a wrong shape", json({ data: { nope: true } })],
    ["a network error", new TypeError("fetch failed")],
    ["a timeout", new DOMException("timeout", "TimeoutError")],
  ])("returns null after %s", async (_n, response) => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubGlobal("fetch", vi.fn(async () => { if (response instanceof Error) throw response; return response.clone(); }));
    expect(await publicFetch("/store", PublicStoreSchema, ["content"])).toBeNull();
    expect(await getBanners()).toEqual([]);
    expect(await listProducts({})).toBeNull();
    expect(await getProduct("x")).toMatchObject({ status: expect.stringMatching(/error|notfound/) });
  });

  it("maps product answers to ok, notfound and error", async () => {
    installPublicApi({ detail: { good: publicDetail("good") } });
    expect(await getProduct("good")).toMatchObject({ status: "ok" });
    expect(await getProduct("missing")).toEqual({ status: "notfound" });
    vi.unstubAllGlobals();
    vi.stubGlobal("fetch", vi.fn(async () => json({}, 500)));
    expect(await getProduct("x")).toEqual({ status: "error" });
  });

  it("encodes the slug in the path", async () => {
    const { calls } = installPublicApi();
    await getProduct("a/../b c");
    expect(calls[0].path).toBe("/products/a%2F..%2Fb%20c");
  });

  it("builds the product query without empty values", () => {
    expect(productQueryString({ tag: "featured", limit: 8 })).toBe("?tag=featured&limit=8");
    expect(productQueryString({ q: "", in_stock: false, type: undefined })).toBe("");
    expect(productQueryString({ in_stock: true, sort: "price", offset: 0 })).toBe("?in_stock=true&sort=price&offset=0");
  });

  it("lists products with the catalog tag and the total", async () => {
    const { calls } = installPublicApi({ list: products(3), total: 42 });
    const r = await listProducts({ limit: 100 });
    expect(r?.products).toHaveLength(3);
    expect(r?.total).toBe(42);
    expect(calls[0].init.next).toEqual({ revalidate: 60, tags: ["catalog"] });
  });

  it("accepts a null data array as an empty list", async () => {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubGlobal("fetch", vi.fn(async () => json({ data: null, meta: { total: 0, limit: 20, offset: 0 } })));
    expect(await listProducts({})).toEqual({ products: [], total: 0 });
    void z;
  });
});

describe("whatsapp and link helpers", () => {
  it.each([
    ["081234567890", "6281234567890"],
    ["+62 812-3456-7890", "6281234567890"],
    ["6281234567890", "6281234567890"],
    ["(021) 555-1234", "62215551234"],
    ["12", null],
    ["", null],
    [null, null],
    ["1".repeat(16), null],
  ])("whatsappDigits(%j) is %j", (input, out) => expect(whatsappDigits(input)).toBe(out));

  it("builds wa.me links with an encoded text", () => {
    expect(whatsappUrl("0812345678")).toBe("https://wa.me/62812345678");
    expect(whatsappUrl("0812345678", "Halo & selamat")).toBe("https://wa.me/62812345678?text=Halo%20%26%20selamat");
    expect(whatsappUrl(null, "x")).toBeNull();
  });

  it("allows https links only", () => {
    expect(safeHttpsUrl("https://shopee.co.id/x")).toBe("https://shopee.co.id/x");
    for (const bad of ["http://x.com", "javascript:alert(1)", "//x.com", "x.com", "", null, "data:text/html,x"]) expect(safeHttpsUrl(bad)).toBeNull();
  });

  it("builds profile links from handles and rejects odd ones", () => {
    expect(profileUrl("https://instagram.com/", "@hachi")).toBe("https://instagram.com/hachi");
    expect(profileUrl("https://instagram.com/", "hachi.lota")).toBe("https://instagram.com/hachi.lota");
    expect(profileUrl("https://instagram.com/", "https://instagram.com/hachi")).toBe("https://instagram.com/hachi");
    for (const bad of ["bad handle!", "a/b", "http://x.com", "<script>", "", null]) expect(profileUrl("https://instagram.com/", bad)).toBeNull();
  });
});
