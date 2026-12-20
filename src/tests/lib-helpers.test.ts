import { describe, it, expect, vi, afterEach } from "vitest";
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, UploadError, checkFile, readImageSize, uploadFile } from "@/lib/upload";
import { moveItem } from "@/lib/use-drag-sort";
import {
  ProductSchema,
  SLUG_RE,
  emptyProductForm,
  formFromProduct,
  formatMoney,
  parseMoney,
  productBody,
  productFormSchema,
  publishBody,
  type ProductFormValues,
} from "@/features/products/schemas";
import { FakeXHR, fakeFile } from "./fixtures/fake-xhr";
import { productDetail, productDetail2, productRow2 } from "./fixtures/products";

afterEach(() => vi.unstubAllGlobals());

describe("checkFile", () => {
  const ok = (type: string, size: number, allowVideo = true) => checkFile({ type, size }, { allowVideo });

  it.each([
    ["image/jpeg", 1024],
    ["image/png", 1024],
    ["image/webp", MAX_IMAGE_BYTES],
  ])("TC-LIB-01 accepts %s of %d bytes", (type, size) => {
    expect(ok(type, size)).toEqual({ ok: true, kind: "image" });
  });

  it("TC-LIB-01 accepts an MP4 up to 30 MB", () => {
    expect(ok("video/mp4", MAX_VIDEO_BYTES)).toEqual({ ok: true, kind: "video" });
  });

  it.each([
    ["image/jpeg", MAX_IMAGE_BYTES + 1, /5 MB/],
    ["video/mp4", MAX_VIDEO_BYTES + 1, /30 MB/],
    ["image/gif", 1024, /JPG, PNG or WebP/],
    ["application/pdf", 1024, /JPG, PNG or WebP/],
    ["image/jpeg", 0, /empty/],
  ])("TC-LIB-01 rejects %s of %d bytes", (type, size, message) => {
    const r = ok(type, size);
    expect(r.ok).toBe(false);
    expect(r.ok === false && r.message).toMatch(message);
  });

  it("TC-LIB-01 refuses a video when videos are not allowed (banners)", () => {
    expect(ok("video/mp4", 1024, false).ok).toBe(false);
  });
});

describe("uploadFile", () => {
  it("TC-LIB-02 PUTs with the given headers and reports progress", async () => {
    FakeXHR.install();
    const seen: number[] = [];
    const file = fakeFile("a.jpg", "image/jpeg");
    await uploadFile("https://storage.test/u", { "Content-Type": "image/jpeg" }, file, (p) => seen.push(p));
    const x = FakeXHR.instances[0];
    expect(x).toMatchObject({ method: "PUT", url: "https://storage.test/u", headers: { "Content-Type": "image/jpeg" }, body: file });
    expect(seen).toEqual([50, 100]);
  });

  it("TC-LIB-02 rejects on a non-2xx answer and on a network error", async () => {
    FakeXHR.install();
    FakeXHR.nextStatus = 403;
    await expect(uploadFile("u", {}, fakeFile("a.jpg", "image/jpeg"))).rejects.toBeInstanceOf(UploadError);
    FakeXHR.install();
    FakeXHR.fail = true;
    await expect(uploadFile("u", {}, fakeFile("a.jpg", "image/jpeg"))).rejects.toThrow(/could not be uploaded/);
  });
});

describe("readImageSize", () => {
  it("TC-LIB-03 returns the size of an image", async () => {
    const close = vi.fn();
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 4, height: 3, close })));
    expect(await readImageSize(fakeFile("a.png", "image/png"))).toEqual({ width: 4, height: 3 });
    expect(close).toHaveBeenCalled();
  });

  it("TC-LIB-03 returns null for a broken file, a video, or no browser support", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn(async () => { throw new Error("bad"); }));
    expect(await readImageSize(fakeFile("a.png", "image/png"))).toBeNull();
    const spy = vi.fn();
    vi.stubGlobal("createImageBitmap", spy);
    expect(await readImageSize(fakeFile("a.mp4", "video/mp4"))).toBeNull();
    expect(spy).not.toHaveBeenCalled();
    vi.stubGlobal("createImageBitmap", undefined);
    expect(await readImageSize(fakeFile("a.png", "image/png"))).toBeNull();
  });
});

describe("moveItem", () => {
  const ids = ["a", "b", "c", "d"];
  it("TC-LIB-04 moves an item", () => {
    expect(moveItem(ids, 3, 0)).toEqual(["d", "a", "b", "c"]);
    expect(moveItem(ids, 0, 3)).toEqual(["b", "c", "d", "a"]);
  });
  it("TC-LIB-04 returns the same array for no-op moves", () => {
    expect(moveItem(ids, 1, 1)).toBe(ids);
    expect(moveItem(ids, 4, 0)).toBe(ids);
    expect(moveItem(ids, 0, -1)).toBe(ids);
    expect(moveItem(ids, 0, 9)).toBe(ids);
  });
  it("does not change the input", () => {
    moveItem(ids, 0, 3);
    expect(ids).toEqual(["a", "b", "c", "d"]);
  });
});

describe("money and slug helpers", () => {
  it("TC-LIB-05 formats and parses money", () => {
    expect(formatMoney("150000")).toBe("150.000");
    expect(formatMoney("")).toBe("");
    expect(parseMoney("1a5.0b00")).toBe("15000");
    expect(parseMoney("abc")).toBe("");
    expect(parseMoney("007")).toBe("7");
    expect(parseMoney("0")).toBe("0");
    expect(parseMoney("9".repeat(20))).toHaveLength(15);
    expect(Number.isSafeInteger(Number(parseMoney("9".repeat(20))))).toBe(true);
  });

  it.each(["claret-2026", "a", "a1-b2"])("TC-LIB-05 accepts slug %s", (s) => expect(SLUG_RE.test(s)).toBe(true));
  it.each(["Claret", "claret_", "-claret", "claret--2026", "claret-", "cla ret", ""])("TC-LIB-05 rejects slug %j", (s) =>
    expect(SLUG_RE.test(s)).toBe(false)
  );
});

describe("product schemas", () => {
  it("parses the Go shapes: null tags, missing components, media and cost", () => {
    const p = ProductSchema.parse(productRow2);
    expect(p.tags).toEqual([]);
    expect(p.components).toEqual([]);
    expect(p.media).toEqual([]);
    expect(p.cost).toBeUndefined();
    const d = ProductSchema.parse(productDetail2);
    expect(d.cost?.warnings).toEqual([]);
    expect(ProductSchema.parse(productDetail).media).toHaveLength(3);
    expect(() => ProductSchema.parse({ ...productRow2, price: "25000" })).toThrow();
  });

  const valid: ProductFormValues = {
    ...emptyProductForm,
    name: "CLARET",
    price: "150000",
    components: [{ item_id: "fin-1", qty: "1" }],
  };
  const parse = (over: Partial<ProductFormValues>) => productFormSchema.safeParse({ ...valid, ...over });
  const paths = (r: ReturnType<typeof parse>) => (r.success ? [] : r.error.issues.map((i) => i.path.join(".")));

  it("TC-PRF-01 accepts a minimal product and builds the body without slug or allow_without_image", () => {
    const r = parse({});
    expect(r.success).toBe(true);
    const body = productBody(r.data!);
    expect(body).toEqual({
      type: "hamper", name: "CLARET", short_description: null, description: null, price: 150000, sale_price: null, tags: [],
      sales_quota: null, sort_order: 0, components: [{ item_id: "fin-1", qty: 1 }], is_published: false,
    });
    expect("slug" in body).toBe(false);
    expect("allow_without_image" in body).toBe(false);
  });

  it.each([
    ["empty name", { name: " " }, "name"],
    ["name over 200", { name: "x".repeat(201) }, "name"],
    ["missing price", { price: "" }, "price"],
    ["negative price", { price: "-1" }, "price"],
    ["bad slug", { slug: "Claret 2026" }, "slug"],
    ["quota -1", { sales_quota: "-1" }, "sales_quota"],
    ["quota 2.5", { sales_quota: "2.5" }, "sales_quota"],
    ["sort order text", { sort_order: "x" }, "sort_order"],
  ])("TC-PRF-02/03/07 rejects %s", (_n, over, path) => {
    expect(paths(parse(over))).toContain(path);
  });

  it("TC-PRF-07 accepts empty quota, 0 and a negative sort order", () => {
    expect(parse({ sales_quota: "" }).success).toBe(true);
    expect(parse({ sales_quota: "0" }).success).toBe(true);
    expect(parse({ sort_order: "-5" }).success).toBe(true);
  });

  it("TC-PRF-05 applies the sale rules", () => {
    expect(paths(parse({ tags: ["sale"] }))).toContain("sale_price");
    expect(paths(parse({ tags: ["sale"], sale_price: "150000" }))).toContain("sale_price");
    expect(paths(parse({ sale_price: "200000" }))).toContain("sale_price");
    expect(parse({ tags: ["sale"], sale_price: "100000" }).success).toBe(true);
    expect(parse({ tags: [], sale_price: "100000" }).success).toBe(true);
  });

  it("TC-PRF-06 sends tags in a fixed order", () => {
    const v = productFormSchema.parse({ ...valid, tags: ["new", "featured"] });
    expect(productBody(v).tags).toEqual(["featured", "new"]);
  });

  it("TC-PRF-08 checks component lines", () => {
    expect(paths(parse({ components: [{ item_id: "", qty: "1" }] }))).toContain("components.0.item_id");
    expect(paths(parse({ components: [{ item_id: "fin-1", qty: "0" }] }))).toContain("components.0.qty");
    expect(paths(parse({ components: [{ item_id: "fin-1", qty: "1.5" }] }))).toContain("components.0.qty");
    expect(paths(parse({ components: [{ item_id: "fin-1", qty: "1" }, { item_id: "fin-1", qty: "2" }] }))).toContain("components.1.item_id");
    expect(parse({ components: [] }).success).toBe(true);
  });

  it("TC-PRF-09 needs exactly one component with quantity 1 for a single product", () => {
    expect(paths(parse({ type: "single", components: [] }))).toContain("components");
    expect(paths(parse({ type: "single", components: [{ item_id: "fin-1", qty: "2" }] }))).toContain("components");
    expect(paths(parse({ type: "single", components: [{ item_id: "fin-1", qty: "1" }, { item_id: "fin-2", qty: "1" }] }))).toContain("components");
    expect(parse({ type: "single", components: [{ item_id: "fin-1", qty: "1" }] }).success).toBe(true);
  });

  it("TC-PLS-05/07 builds the full publish body from a saved product", () => {
    const p = ProductSchema.parse(productDetail);
    expect(publishBody(p, false)).toEqual({
      type: "hamper", slug: "claret-christmas-2026", name: "CLARET", short_description: "Warm gift box", description: "A box",
      price: 150000, sale_price: 100000, tags: ["featured", "sale"], sales_quota: 200, sort_order: 10,
      components: [{ item_id: "fin-1", qty: 1 }, { item_id: "fin-2", qty: 2 }], is_published: false,
    });
  });

  it("round-trips a saved product through the form", () => {
    const p = ProductSchema.parse(productDetail);
    expect(formFromProduct(p)).toMatchObject({ price: "150000", sale_price: "100000", sales_quota: "200", sort_order: "10", tags: ["featured", "sale"] });
    expect(productFormSchema.safeParse(formFromProduct(p)).success).toBe(true);
  });
});
