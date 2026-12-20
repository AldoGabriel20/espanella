import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { join } from "node:path";

vi.mock("next/navigation", () => ({
  usePathname: () => "/shop/x",
  notFound: () => {
    throw Object.assign(new Error("NEXT_NOT_FOUND"), { digest: "NEXT_NOT_FOUND" });
  },
}));

import ShopPage, { revalidate as shopRevalidate } from "@/app/(public)/shop/(list)/page";
import ProductPage, { generateStaticParams, revalidate as pdpRevalidate } from "@/app/(public)/shop/[slug]/page";
import { CartDrawer } from "@/components/layout/CartDrawer";
import { CartProvider } from "@/features/cart/CartProvider";
import { STORAGE_KEY } from "@/features/cart/cart";
import { BuyBox } from "@/features/shop/components/BuyBox";
import { ProductGallery } from "@/features/shop/components/ProductGallery";
import { ShareButton } from "@/features/shop/components/ShareButton";
import { productJsonLd } from "@/features/shop/components/JsonLd";
import { PAGE_SIZE, paginate, soldOutLast } from "@/features/shop/list";
import { DEFAULTS, parseParams, shopHref, toQuery } from "@/features/shop/params";
import { ProductCard } from "@/features/shop/components/ProductCard";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { PublicDetailSchema, PublicProductSchema } from "@/features/shop/schemas";
import { id } from "@/content/id";
import { installPublicApi, products } from "./fixtures/public-api";
import { publicDetail, publicImage, publicProduct } from "./fixtures/products";

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const renderShop = async (sp: Record<string, string | string[] | undefined> = {}) => render(await ShopPage({ searchParams: Promise.resolve(sp) }));
const detail = (slug: string, over: Record<string, unknown> = {}) => PublicDetailSchema.parse(publicDetail(slug, over));
const listCall = (calls: { path: string; search: string }[]) => new URLSearchParams(calls.find((c) => c.path === "/products")!.search);

describe("URL parameters", () => {
  it("TC-PRM-01 parses every filter, repeats and spaces", () => {
    expect(parseParams({ type: "hamper", tag: "sale", q: " claret  ", available: "1", sort: "price", page: "2" })).toEqual({
      type: "hamper", tag: "sale", q: "claret", available: true, sort: "price", page: 2,
    });
    expect(parseParams({ type: ["single", "hamper"], q: ["a b", "c"] })).toMatchObject({ type: "single", q: "a b" });
    expect(parseParams({ q: "x".repeat(300) }).q).toHaveLength(100);
  });

  it("TC-PRM-02 bad values fall back to defaults and never reach the API", () => {
    const p = parseParams({ type: "evil", tag: "x", sort: "drop table", page: "-5", available: "maybe", q: "y".repeat(5000) });
    expect(p).toEqual({ ...DEFAULTS, q: "y".repeat(100) });
    for (const page of ["abc", "1e9", "0", "-1", "99999"]) expect(parseParams({ page }).page).toBe(1);
    const q = toQuery(p);
    expect(q).toMatchObject({ sort: "-created_at", limit: 100, offset: 0, in_stock: false });
    expect(q.type).toBeUndefined();
    expect(q.tag).toBeUndefined();
  });

  it("TC-PRM-03 builds URLs without defaults, resets the page, and round-trips", () => {
    const cur = parseParams({ type: "hamper", sort: "name", page: "3" });
    expect(shopHref(DEFAULTS)).toBe("/shop");
    expect(shopHref(cur, { tag: "sale" })).toBe("/shop?type=hamper&tag=sale&sort=name");
    expect(shopHref(cur, { page: 4 })).toBe("/shop?type=hamper&sort=name&page=4");
    expect(shopHref(cur, { type: null })).toBe("/shop?sort=name");
    for (const change of [{ tag: "new" as const }, { available: true }, { q: "a b&c" }, { sort: "-price" as const }, { page: 2 }]) {
      const href = shopHref(cur, change);
      const back = parseParams(Object.fromEntries(new URL(href, "http://x").searchParams));
      expect(back).toEqual({ ...cur, page: 1, ...change });
    }
  });
});

describe("shop list logic", () => {
  it("TC-SHP-08 soldOutLast keeps the order inside each group", () => {
    const xs = [{ n: 1, is_sold_out: false }, { n: 2, is_sold_out: true }, { n: 3, is_sold_out: false }, { n: 4, is_sold_out: true }];
    expect(soldOutLast(xs).map((x) => x.n)).toEqual([1, 3, 2, 4]);
  });

  it("TC-SHP-09 paginate clamps a page past the end", () => {
    const xs = Array.from({ length: 30 }, (_, i) => i);
    expect(paginate(xs, 1)).toMatchObject({ page: 1, pages: 3 });
    expect(paginate(xs, 3).items).toHaveLength(6);
    expect(paginate(xs, 4)).toMatchObject({ page: 3, pages: 3 });
    expect(paginate([], 1)).toEqual({ items: [], page: 1, pages: 1 });
    expect(PAGE_SIZE).toBe(12);
  });
});

describe("/shop", () => {
  it("TC-SHP-01 asks once for 100 products, cached by tag, and shows 12 cards under one h1", async () => {
    const { calls } = installPublicApi({ list: products(30) });
    await renderShop();
    const lists = calls.filter((c) => c.path === "/products");
    expect(lists).toHaveLength(1);
    const q = listCall(calls);
    expect([q.get("limit"), q.get("offset"), q.get("sort")]).toEqual(["100", "0", "-created_at"]);
    expect(lists[0].init.next).toEqual({ revalidate: 60, tags: ["catalog"] });
    expect(shopRevalidate).toBe(60);
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(12); // card names sit right under the h1
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("TC-SHP-02 sends type, tag, in_stock and q and marks the active chips", async () => {
    const { calls } = installPublicApi({ list: products(3) });
    await renderShop({ type: "single", tag: "new", available: "1", q: "claret" });
    const q = listCall(calls);
    expect([q.get("type"), q.get("tag"), q.get("in_stock"), q.get("q")]).toEqual(["single", "new", "true", "claret"]);
    const active = screen.getAllByRole("link").filter((l) => l.getAttribute("aria-current") === "true").map((l) => l.textContent);
    expect(active).toEqual([id.shop.types.single, id.ui.tags.new]);
    expect(screen.getByLabelText(id.shop.available)).toBeChecked();
  });

  it("TC-SHP-03 sends each sort and the select shows it", async () => {
    for (const [sort, label] of Object.entries(id.shop.sorts)) {
      const { calls } = installPublicApi({ list: products(2) });
      const { unmount } = await renderShop({ sort });
      expect(listCall(calls).get("sort")).toBe(sort);
      expect(screen.getByLabelText(id.shop.sort)).toHaveValue(sort);
      expect(within(screen.getByLabelText(id.shop.sort)).getByRole("option", { name: label })).toBeInTheDocument();
      unmount();
    }
  });

  it("TC-SHP-04 chips are real links and search is a labelled GET form", async () => {
    installPublicApi({ list: products(2) });
    const { container } = await renderShop({ type: "hamper" });
    expect(screen.getByRole("link", { name: id.shop.types.single })).toHaveAttribute("href", "/shop?type=single");
    expect(screen.getByRole("link", { name: id.ui.tags.sale })).toHaveAttribute("href", "/shop?type=hamper&tag=sale");
    const form = container.querySelector("form")!;
    expect(form).toHaveAttribute("method", "get");
    expect(form).toHaveAttribute("action", "/shop");
    expect(screen.getByLabelText(id.shop.search)).toHaveAttribute("name", "q");
    expect(form.querySelector('input[type="hidden"][name="type"]')).toHaveValue("hamper");
  });

  it("TC-SHP-04 a select or checkbox change submits the form, typing does not", async () => {
    installPublicApi({ list: products(2) });
    const { container } = await renderShop();
    const form = container.querySelector("form")!;
    const submit = vi.fn();
    form.requestSubmit = submit;
    fireEvent.change(screen.getByLabelText(id.shop.search), { target: { value: "abc" } });
    expect(submit).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(id.shop.sort), { target: { value: "price" } });
    fireEvent.click(screen.getByLabelText(id.shop.available));
    expect(submit).toHaveBeenCalledTimes(2);
  });

  it("TC-SHP-05 shows Hapus filter only with an active filter", async () => {
    installPublicApi({ list: products(2) });
    const first = await renderShop();
    expect(screen.queryByRole("link", { name: id.shop.clear })).not.toBeInTheDocument();
    first.unmount();
    await renderShop({ tag: "sale" });
    expect(screen.getByRole("link", { name: id.shop.clear })).toHaveAttribute("href", "/shop");
  });

  it("TC-SHP-06 announces the count", async () => {
    installPublicApi({ list: products(23) });
    const a = await renderShop();
    expect(screen.getByRole("status")).toHaveTextContent("23 produk");
    a.unmount();
    installPublicApi({ list: products(1) });
    await renderShop();
    expect(screen.getByRole("status")).toHaveTextContent("1 produk");
  });

  it("TC-SHP-07 shows an empty state with a way out", async () => {
    installPublicApi({ list: [] });
    await renderShop({ q: "zzz" });
    expect(screen.getByText(id.shop.empty)).toBeInTheDocument();
    expect(screen.queryAllByRole("heading", { level: 2 })).toHaveLength(0);
    expect(screen.getAllByRole("link", { name: id.shop.clear }).length).toBeGreaterThan(0);
  });

  it("TC-SHP-08 dims sold-out cards and puts them last", async () => {
    installPublicApi({ list: products(5, (i) => (i === 1 || i === 2 ? { is_sold_out: true, remaining: 0 } : {})) });
    await renderShop();
    const names = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(names).toEqual(["Produk 0", "Produk 3", "Produk 4", "Produk 1", "Produk 2"]);
    expect(screen.getAllByRole("link").filter((l) => l.hasAttribute("data-sold-out"))).toHaveLength(2);
  });

  it("TC-SHP-09 pages 12, 12, 6 and page 4 shows page 3", async () => {
    const counts: number[] = [];
    for (const page of ["1", "2", "3", "4"]) {
      installPublicApi({ list: products(30) });
      const { unmount } = await renderShop({ page });
      counts.push(screen.getAllByRole("heading", { level: 2 }).length);
      const nav = screen.getByRole("navigation", { name: id.shop.pagination });
      const here = within(nav).getAllByRole("link").filter((l) => l.getAttribute("aria-current") === "page");
      expect(here).toHaveLength(1);
      expect(here[0].textContent).toBe(page === "4" ? "3" : page);
      expect(!!within(nav).queryByText(id.shop.prev)).toBe(page !== "1");
      expect(!!within(nav).queryByText(id.shop.next)).toBe(page !== "3" && page !== "4");
      unmount();
    }
    expect(counts).toEqual([12, 12, 6, 6]);
  });

  it("TC-SHP-09 page links keep the filters", async () => {
    installPublicApi({ list: products(30) });
    await renderShop({ tag: "sale" });
    expect(screen.getByRole("link", { name: id.shop.page(2) })).toHaveAttribute("href", "/shop?tag=sale&page=2");
  });

  it("TC-SHP-10 uses at most 100 products and does not crash with a larger total", async () => {
    installPublicApi({ list: products(100), total: 140 });
    await renderShop({ page: "9" });
    expect(screen.getByRole("status")).toHaveTextContent("100 produk");
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(4);
    expect(readFileSync(join(__dirname, "../features/shop/list.ts"), "utf8")).toContain("ponytail:");
  });

  it("TC-SHP-11 shows an error state with a retry link to the same URL", async () => {
    installPublicApi({ list: 500 });
    await renderShop({ tag: "sale", page: "2" });
    expect(screen.getByRole("alert")).toHaveTextContent(id.shop.error);
    expect(screen.getByRole("link", { name: id.shop.retry })).toHaveAttribute("href", "/shop?tag=sale&page=2");
    expect(screen.queryByText(/at |Error:/)).not.toBeInTheDocument();
  });

  it("TC-SHP-12 the grid is 2, 3 and 4 columns", async () => {
    installPublicApi({ list: products(2) });
    await renderShop();
    const grid = screen.getAllByRole("list").find((l) => l.className.includes("grid-cols-2"))!;
    expect(grid.className).toMatch(/grid-cols-2.*md:grid-cols-3.*lg:grid-cols-4/);
    expect(grid.className).toMatch(/gap-3.*lg:gap-6/);
  });
});

describe("product page", () => {
  const page = async (slug: string, api: Parameters<typeof installPublicApi>[0] = {}) => {
    installPublicApi({ detail: { [slug]: publicDetail(slug) }, list: products(6), ...api });
    return render(
      <CartProvider>
        {await ProductPage({ params: Promise.resolve({ slug }) })}
        <CartDrawer />
      </CartProvider>
    );
  };

  it("TC-PDP-01 loads, 404s, encodes the slug and is cached", async () => {
    const { calls } = installPublicApi({ detail: { "claret-christmas-2026": publicDetail("claret-christmas-2026") }, list: products(2) });
    render(<CartProvider>{await ProductPage({ params: Promise.resolve({ slug: "claret-christmas-2026" }) })}</CartProvider>);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("CLARET-CHRISTMAS-2026");
    expect(calls.find((c) => c.path.startsWith("/products/"))!.init.next).toEqual({ revalidate: 60, tags: ["catalog"] });
    await expect(ProductPage({ params: Promise.resolve({ slug: "missing" }) })).rejects.toMatchObject({ digest: expect.stringContaining("NOT_FOUND") });
    const odd = installPublicApi({ detail: {} });
    await ProductPage({ params: Promise.resolve({ slug: "../admin/x" }) }).catch(() => {});
    expect(odd.fetchMock.mock.calls.map((c) => String(c[0])).find((u) => u.includes("admin"))).toContain("..%2Fadmin%2Fx");
    expect(pdpRevalidate).toBe(60);
    expect(generateStaticParams()).toEqual([]);
  });

  it("TC-PDP-02 gallery follows thumbnails and arrow keys, videos get controls", async () => {
    const user = userEvent.setup();
    const d = detail("g", { images: [publicImage(1, { alt: null }), publicImage(2)], videos: [{ url: "https://storage.test/v.mp4", alt: null, width: null, height: null }] });
    const { container } = render(<ProductGallery name="Hamper G" type="hamper" images={d.images} videos={d.videos} />);
    expect(screen.getByRole("group", { name: id.pdp.gallery })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Hamper G" })).toBeInTheDocument(); // alt falls back to the name
    await user.click(screen.getByRole("button", { name: id.pdp.thumb(2) }));
    expect(screen.getByRole("img", { name: "Foto 2" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(id.pdp.position(2, 3));
    await user.keyboard("{ArrowRight}");
    expect(container.querySelector("video")).toHaveAttribute("controls");
    expect(screen.getByRole("button", { name: id.pdp.thumb(3) })).toHaveFocus();
    expect(screen.getByRole("button", { name: id.pdp.thumb(3) })).toHaveTextContent(id.pdp.playVideo);
    await user.keyboard("{ArrowRight}{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("status")).toHaveTextContent(id.pdp.position(1, 3));
  });

  it("TC-PDP-03 no media shows the placeholder and no thumbnails", () => {
    render(<ProductGallery name="Kosong" type="single" images={[]} videos={[]} />);
    expect(screen.getByRole("img", { name: "Kosong" })).toHaveAttribute("data-type", "single");
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });

  it("TC-PDP-04 shows price, quota line, and nothing about stock for unlimited products", async () => {
    const a = await page("claret");
    const info = within(screen.getByRole("heading", { level: 1 }).parentElement!); // related cards show prices too
    expect(info.getByText("Rp100.000")).toBeInTheDocument();
    expect(info.getByText("Rp150.000").tagName).toBe("S");
    expect(info.getByText("Terjual 42 · tersisa 158")).toBeInTheDocument();
    expect(info.getByRole("progressbar")).toBeInTheDocument();
    a.unmount();
    await page("free", { list: [], detail: { free: publicDetail("free", { sales_quota: null, remaining: null, sold_count: 0 }) } });
    expect(screen.queryByText(/tersisa/)).not.toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("TC-PDP-05 stops at the remaining count, or at 99 when unlimited", async () => {
    const user = userEvent.setup();
    const d = detail("few", { remaining: 3, sales_quota: 10, sold_count: 7 });
    const a = render(<CartProvider><BuyBox product={d} whatsapp={null} /></CartProvider>);
    const box = screen.getByRole("textbox", { name: id.ui.qty });
    await user.click(screen.getByRole("button", { name: id.ui.qtyIncrease }));
    await user.click(screen.getByRole("button", { name: id.ui.qtyIncrease }));
    expect(screen.getByRole("button", { name: id.ui.qtyIncrease })).toBeDisabled();
    await user.clear(box);
    await user.type(box, "9");
    await user.tab();
    expect(box).toHaveValue("3");
    expect(screen.getByText(id.ui.onlyLeft(3))).toBeInTheDocument();
    a.unmount();
    render(<CartProvider><BuyBox product={detail("any", { remaining: null, sales_quota: null })} whatsapp={null} /></CartProvider>);
    const b = screen.getByRole("textbox", { name: id.ui.qty });
    await user.clear(b);
    await user.type(b, "500");
    await user.tab();
    expect(b).toHaveValue("99");
  });

  it("TC-PDP-06 sold out disables the controls and offers WhatsApp when a number exists", () => {
    const d = detail("gone", { is_sold_out: true, remaining: 0 });
    const a = render(<CartProvider><BuyBox product={d} whatsapp="081234567890" /></CartProvider>);
    expect(screen.getByRole("button", { name: id.pdp.soldOut })).toBeDisabled();
    expect(screen.getByRole("button", { name: id.ui.qtyIncrease })).toBeDisabled();
    const href = screen.getByRole("link", { name: id.pdp.contactSoldOut }).getAttribute("href")!;
    expect(href.startsWith("https://wa.me/6281234567890?text=")).toBe(true);
    const text = decodeURIComponent(href.split("text=")[1]);
    expect(text).toContain("GONE");
    expect(text).toContain("/shop/gone");
    a.unmount();
    render(<CartProvider><BuyBox product={d} whatsapp={null} /></CartProvider>);
    expect(screen.queryByRole("link", { name: id.pdp.contactSoldOut })).not.toBeInTheDocument();
  });

  it("TC-PDP-07 adds to the cart with the right line, opens the drawer on its heading, and stops at the limit", async () => {
    const user = userEvent.setup();
    await page("claret");
    await user.click(screen.getByRole("button", { name: id.ui.qtyIncrease }));
    const add = screen.getByRole("button", { name: id.pdp.addToCart });
    await user.click(add);
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(within(dialog).getByRole("heading", { name: id.cart.title })).toHaveFocus());
    await user.keyboard("{Escape}");
    await waitFor(() => expect(add).toHaveFocus());
    await user.click(add);
    await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
    await waitFor(() => {
      const lines = JSON.parse(window.localStorage.getItem(STORAGE_KEY)!);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatchObject({ product_id: "id-claret", quantity: 4, unit_price: 100000, image_url: "https://storage.test/p-1.jpg", max_quantity: 158 });
    });
  });

  it("TC-PDP-07 says so at the limit and does not go over", async () => {
    const user = userEvent.setup();
    render(<CartProvider><BuyBox product={detail("few", { remaining: 2 })} whatsapp={null} /></CartProvider>);
    await user.click(screen.getByRole("button", { name: id.ui.qtyIncrease }));
    await user.click(screen.getByRole("button", { name: id.pdp.addToCart }));
    expect(screen.getByText(id.pdp.maxReached)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: id.pdp.addToCart }));
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)[0].quantity).toBe(2));
  });

  it("TC-PDP-08 accordions are native details; components are listed; no stock or cost leaks", async () => {
    const { container } = await page("claret", {
      detail: { claret: { ...publicDetail("claret"), stock: 77, unit_cost: 12345, rack_value: 999 } },
    });
    const details = Array.from(container.querySelectorAll("details"));
    expect(details.map((d) => d.querySelector("summary")!.textContent)).toEqual([id.pdp.contents, id.pdp.delivery, id.pdp.care]);
    expect(details[0]).toHaveTextContent("Linen Spray × 1");
    expect(details[1]).toHaveTextContent(id.pdp.deliveryText);
    const text = container.textContent!;
    expect(text).not.toMatch(/12345|12\.345|77 |rack/i);
  });

  it("TC-PDP-09 writes valid, escaped Product JSON-LD", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://shop.test/");
    const { container } = await page("claret");
    const ld = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(ld).toMatchObject({
      "@type": "Product", name: "CLARET", image: ["https://storage.test/p-1.jpg"],
      offers: { price: 100000, priceCurrency: "IDR", availability: "https://schema.org/InStock", url: "https://shop.test/shop/claret" },
    });
    const soldOut = productJsonLd(detail("s", { is_sold_out: true }));
    expect(soldOut.offers.availability).toBe("https://schema.org/OutOfStock");
    const bare = productJsonLd(detail("b", { primary_image: null, images: [] }));
    expect(bare.image).toBeUndefined();
  });

  it("TC-PDP-09 a name with </script> cannot close the tag", async () => {
    const { container } = await page("evil", { detail: { evil: publicDetail("evil", { name: "</script><b>x" }) } });
    const script = container.querySelector('script[type="application/ld+json"]')!;
    expect(script.textContent).not.toContain("</script>");
    expect(JSON.parse(script.textContent!).name).toBe("</script><b>x");
    expect(container.querySelector("b")).toBeNull();
  });

  it("TC-PDP-10 shares with the share sheet, or copies the link", async () => {
    const user = userEvent.setup();
    const share = vi.fn().mockRejectedValueOnce(Object.assign(new Error("cancel"), { name: "AbortError" })).mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    const a = render(<ShareButton title="Claret" />);
    await user.click(screen.getByRole("button", { name: id.pdp.share }));
    expect(share).toHaveBeenCalledWith({ title: "Claret", url: window.location.href });
    expect(screen.getByRole("status")).toBeEmptyDOMElement(); // cancel is not an error
    a.unmount();
    // @ts-expect-error remove the stub
    delete navigator.share;
    const write = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(navigator.clipboard, "writeText").mockImplementation(write);
    render(<ShareButton title="Claret" />);
    await user.click(screen.getByRole("button", { name: id.pdp.share }));
    expect(write).toHaveBeenCalledWith(window.location.href);
    expect(screen.getByRole("status")).toHaveTextContent(id.pdp.copied);
  });

  it("TC-PDP-11 shows up to 4 related products of the same type, never the current one", async () => {
    const { calls } = installPublicApi({ detail: { "prod-0": publicDetail("prod-0") }, list: products(6) });
    render(<CartProvider>{await ProductPage({ params: Promise.resolve({ slug: "prod-0" }) })}</CartProvider>);
    const row = screen.getByRole("region", { name: id.pdp.related });
    const names = within(row).getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(names).toHaveLength(4);
    expect(names).not.toContain("Produk 0");
    expect(new URLSearchParams(calls.filter((c) => c.path === "/products")[0].search).get("type")).toBe("hamper");
  });

  it("TC-PDP-11 hides the row when there are none or the call fails", async () => {
    for (const list of [[], 500] as const) {
      const { unmount } = await page("claret", { list: list as never });
      expect(screen.queryByText(id.pdp.related)).not.toBeInTheDocument();
      unmount();
    }
  });

  it("TC-PDP-12 the buy bar is fixed below lg, static from lg, and keeps the safe area", async () => {
    const { container } = await page("claret");
    const bar = screen.getByRole("group", { name: id.pdp.buyBar });
    expect(bar.className).toMatch(/\bfixed\b.*\bbottom-0\b/);
    expect(bar.className).toContain("lg:static");
    expect(bar.className).toContain("env(safe-area-inset-bottom)");
    expect(within(bar).getByRole("button", { name: id.pdp.addToCart })).toBeInTheDocument();
    expect(container.querySelector(".pb-28")).not.toBeNull();
  });

  it("TC-PDP-13 a 500 gives an error state with a link back, not a 404", async () => {
    installPublicApi({ detail: { boom: 500 as never } });
    render(await ProductPage({ params: Promise.resolve({ slug: "boom" }) }));
    expect(screen.getByRole("alert")).toHaveTextContent(id.pdp.error);
    expect(screen.getByRole("link", { name: id.pdp.back })).toHaveAttribute("href", "/shop");
    installPublicApi({ detail: { boom: new Error("net") as never } });
    render(await ProductPage({ params: Promise.resolve({ slug: "boom" }) }));
    expect(screen.getAllByRole("alert")).toHaveLength(2);
  });
});

describe("T5.6 accessibility fixes", () => {
  it("TC-FIX-01 card names are h2 on the shop list and h3 inside a titled row", async () => {
    installPublicApi({ list: products(2) });
    const a = await renderShop();
    expect(screen.queryAllByRole("heading", { level: 3 })).toHaveLength(0);
    a.unmount();
    render(<ProductCard product={PublicProductSchema.parse(publicProduct("x"))} />);
    expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent("X");
  });

  it("TC-FIX-01 tags on a card sit on a solid backdrop, so their tint never depends on the photo", () => {
    const { container } = render(<ProductCard product={PublicProductSchema.parse(publicProduct("x", { tags: ["sale"] }))} />);
    const tag = screen.getByText(id.ui.tags.sale).closest("span.inline-flex")!;
    expect(tag.parentElement!.className).toContain("bg-background");
    expect(tag.className).toContain("bg-accent/[0.08]");
    expect(container.querySelector("img")).not.toBeNull();
  });

  it("TC-FIX-01 the WhatsApp button is inside a landmark", () => {
    render(<WhatsAppButton number="081234567890" />);
    expect(screen.getByRole("complementary")).toContainElement(screen.getByRole("link", { name: id.whatsapp.label }));
  });
});
