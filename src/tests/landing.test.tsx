import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import LandingPage, { revalidate } from "@/app/(public)/page";
import { HeroSlider } from "@/features/shop/components/HeroSlider";
import { ProductCard } from "@/features/shop/components/ProductCard";
import { PublicProductSchema, PublicBannerSchema } from "@/features/shop/schemas";
import { id } from "@/content/id";
import { installPublicApi, products } from "./fixtures/public-api";
import { publicBanner, publicProduct, publicStore } from "./fixtures/products";

const banners = (n: number, over: (i: number) => Record<string, unknown> = () => ({})) =>
  Array.from({ length: n }, (_, i) => PublicBannerSchema.parse(publicBanner(String(i + 1), { title: `Judul ${i + 1}`, ...over(i) })));

const reduced = (on: boolean) => {
  const listeners = new Set<() => void>();
  window.matchMedia = vi.fn(() => ({
    get matches() { return on; },
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  })) as unknown as typeof window.matchMedia;
  return listeners;
};

beforeEach(() => {
  reduced(false);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const slideTitles = () => screen.getAllByRole("group", { hidden: true }).filter((g) => g.hasAttribute("data-slide"));
const currentSlide = () => slideTitles().find((s) => s.getAttribute("aria-hidden") === "false")!;
const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

describe("HeroSlider", () => {
  it("TC-SLD-01 advances every 6 seconds and announces the slide", () => {
    vi.useFakeTimers();
    render(<HeroSlider banners={banners(3)} />);
    expect(within(currentSlide()).getByText("Judul 1")).toBeInTheDocument();
    advance(6000);
    expect(within(currentSlide()).getByText("Judul 2")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Slide 2 dari 3");
    advance(6000);
    expect(within(currentSlide()).getByText("Judul 3")).toBeInTheDocument();
    advance(6000);
    expect(within(currentSlide()).getByText("Judul 1")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "off");
  });

  it("TC-SLD-02 pauses on hover, focus and touch, and restarts after", () => {
    vi.useFakeTimers();
    render(<HeroSlider banners={banners(3)} />);
    const region = screen.getByRole("region", { name: id.landing.heroRegion });

    fireEvent.mouseEnter(region);
    advance(20000);
    expect(within(currentSlide()).getByText("Judul 1")).toBeInTheDocument();
    fireEvent.mouseLeave(region);
    advance(6000);
    expect(within(currentSlide()).getByText("Judul 2")).toBeInTheDocument();

    fireEvent.focus(screen.getByRole("button", { name: id.landing.next }));
    advance(20000);
    expect(within(currentSlide()).getByText("Judul 2")).toBeInTheDocument();
    fireEvent.blur(screen.getByRole("button", { name: id.landing.next }));
    advance(6000);
    expect(within(currentSlide()).getByText("Judul 3")).toBeInTheDocument();

    fireEvent.touchStart(region);
    advance(20000);
    expect(within(currentSlide()).getByText("Judul 3")).toBeInTheDocument();
    fireEvent.touchEnd(region);
    advance(6000);
    expect(within(currentSlide()).getByText("Judul 1")).toBeInTheDocument();
  });

  it("TC-SLD-03 the pause button stops and starts autoplay and stays paused after hover", () => {
    vi.useFakeTimers();
    render(<HeroSlider banners={banners(3)} />);
    const pause = screen.getByRole("button", { name: id.landing.pause });
    expect(pause).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(pause);
    const play = screen.getByRole("button", { name: id.landing.play });
    expect(play).toHaveAttribute("aria-pressed", "true");
    advance(20000);
    expect(within(currentSlide()).getByText("Judul 1")).toBeInTheDocument();
    const region = screen.getByRole("region", { name: id.landing.heroRegion });
    fireEvent.mouseEnter(region);
    fireEvent.mouseLeave(region);
    advance(20000);
    expect(within(currentSlide()).getByText("Judul 1")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
    fireEvent.click(play);
    advance(6000);
    expect(within(currentSlide()).getByText("Judul 2")).toBeInTheDocument();
  });

  it("TC-SLD-04 reduced motion: no autoplay, the button shows paused, controls still work", () => {
    vi.useFakeTimers();
    reduced(true);
    render(<HeroSlider banners={banners(3)} />);
    advance(20000);
    expect(within(currentSlide()).getByText("Judul 1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: id.landing.play })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: id.landing.next }));
    expect(within(currentSlide()).getByText("Judul 2")).toBeInTheDocument();
  });

  it("TC-SLD-04 follows a change of the reduced motion setting and removes its listener", () => {
    vi.useFakeTimers();
    const listeners = reduced(false);
    const view = render(<HeroSlider banners={banners(2)} />);
    expect(listeners.size).toBe(1);
    view.unmount();
    expect(listeners.size).toBe(0);
  });

  it("TC-SLD-05 has working previous, next and dots with names, wrap, and only the current slide exposed", () => {
    vi.useFakeTimers();
    render(<HeroSlider banners={banners(3)} />);
    fireEvent.click(screen.getByRole("button", { name: id.landing.prev }));
    expect(within(currentSlide()).getByText("Judul 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: id.landing.next }));
    expect(within(currentSlide()).getByText("Judul 1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: id.landing.goTo(3) }));
    expect(within(currentSlide()).getByText("Judul 3")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: id.landing.goTo(3) })).toHaveAttribute("aria-current", "true");
    expect(slideTitles().filter((s) => s.getAttribute("aria-hidden") === "true")).toHaveLength(2);
    const dots = screen.getByRole("button", { name: id.landing.goTo(1) }).parentElement!;
    fireEvent.keyDown(dots, { key: "ArrowRight" });
    expect(within(currentSlide()).getByText("Judul 1")).toBeInTheDocument();
    fireEvent.keyDown(dots, { key: "ArrowLeft" });
    expect(within(currentSlide()).getByText("Judul 3")).toBeInTheDocument();
  });

  it("TC-SLD-05 a hidden slide cannot take focus on its button", () => {
    vi.useFakeTimers();
    render(<HeroSlider banners={banners(2)} />);
    const links = screen.getAllByRole("link", { hidden: true });
    expect(links.filter((l) => l.getAttribute("tabindex") === "-1")).toHaveLength(1);
  });

  it("TC-SLD-06 one banner has no controls and no timer", () => {
    vi.useFakeTimers();
    render(<HeroSlider banners={banners(1)} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    advance(30000);
    expect(within(currentSlide()).getByText("Judul 1")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Slide 1 dari 1");
  });

  it("TC-LND-03 shows banner text, a safe CTA, and drops an unsafe one", () => {
    vi.useFakeTimers();
    render(
      <HeroSlider
        banners={banners(3, (i) => [{ cta_url: "/shop" }, { cta_url: "https://example.com/x" }, { cta_url: "javascript:alert(1)" }][i])}
      />
    );
    expect(screen.getAllByText("Hadiah untuk semua", { selector: "p" })).toHaveLength(3);
    const links = screen.getAllByRole("link", { hidden: true });
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/shop", "https://example.com/x"]);
    expect(links[1]).toHaveAttribute("rel", "noopener noreferrer");
  });
});

describe("ProductCard", () => {
  const card = (over: Record<string, unknown> = {}) => render(<ProductCard product={PublicProductSchema.parse(publicProduct("claret-christmas-2026", { name: "CLARET", ...over }))} />);

  it("TC-CRD-01 is one link with the image, name, description and price, and no nested control", () => {
    const { container } = card();
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/shop/claret-christmas-2026");
    expect(container.querySelectorAll("a")).toHaveLength(1);
    expect(container.querySelector("button")).toBeNull();
    const img = within(link).getByRole("img");
    expect(img).toHaveAttribute("alt", "Foto 1");
    expect(container.querySelector(".aspect-square")).toBeTruthy();
    expect(within(link).getByRole("heading", { level: 3, name: "CLARET" })).toBeInTheDocument();
    expect(within(link).getByText("Kotak kado hangat")).toBeInTheDocument();
  });

  it("TC-CRD-01 falls back to the product name for the image alt", () => {
    card({ primary_image: { url: "https://storage.test/x.jpg", alt: null, width: 1, height: 1 } });
    expect(screen.getByRole("img")).toHaveAttribute("alt", "CLARET");
  });

  it("TC-CRD-02 shows the sale price block and a single price", () => {
    const { unmount } = card();
    expect(screen.getByText("Rp100.000")).toBeInTheDocument();
    expect(screen.getByText("Rp150.000").tagName).toBe("S");
    unmount();
    card({ sale_price: null, effective_price: 150000 });
    expect(screen.getByText("Rp150.000").tagName).toBe("SPAN");
  });

  it("TC-CRD-03 shows tags with icons and the quota bar only with a quota", () => {
    const { unmount } = card();
    expect(screen.getByText(id.ui.tags.featured)).toBeInTheDocument();
    expect(screen.getByText(id.ui.tags.sale)).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Terjual 42 dari 200" })).toBeInTheDocument();
    unmount();
    card({ sales_quota: null, remaining: null, tags: [] });
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.queryByText(/Terjual/)).not.toBeInTheDocument();
  });

  it("TC-CRD-03 ignores a tag it does not know", () => {
    card({ tags: ["featured", "mystery"] });
    expect(screen.getByText(id.ui.tags.featured)).toBeInTheDocument();
    expect(screen.queryByText("mystery")).not.toBeInTheDocument();
  });

  it("TC-CRD-04 dims the image and shows Habis for a sold-out product, but keeps the text readable", () => {
    const { container } = card({ is_sold_out: true, sold_count: 200, remaining: 0 });
    expect(screen.getAllByText(id.card.soldOut).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("link")).toHaveAttribute("data-sold-out", "true");
    expect(container.querySelector(".opacity-60")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3 }).closest(".opacity-60")).toBeNull();
  });

  it("TC-CRD-05 shows the placeholder without an image", () => {
    const { container } = card({ primary_image: null, type: "single" });
    expect(screen.getByRole("img", { name: "CLARET" }).tagName.toLowerCase()).toBe("svg");
    expect(container.querySelector('[data-pattern="dots"]')).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });

  it("TC-CRD-06 shows hostile or long text as plain text", () => {
    const hostile = "<script>alert(1)</script>" + "x".repeat(300);
    const { container } = card({ name: hostile, short_description: "<img src=x onerror=alert(1)>" });
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("img[onerror]")).toBeNull();
    expect(screen.getByRole("heading", { level: 3 }).textContent).toContain("<script>");
    expect(screen.getByRole("heading", { level: 3 }).className).toContain("line-clamp-2");
  });
});

describe("landing page", () => {
  const render_ = async () => {
    render(await LandingPage());
  };

  it("TC-LND-01 does not throw when every call fails, and shows the placeholder", async () => {
    installPublicApi({ store: new TypeError("fetch failed"), banners: 500, tags: { featured: 500, new: new Error("boom"), sale: 503 } });
    await render_();
    expect(screen.getAllByRole("heading", { level: 1, hidden: true })).toHaveLength(1);
    expect(screen.getByText(id.ui.placeholderHeadline)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: id.landing.placeholderCta })).toHaveAttribute("href", "/shop");
    for (const t of Object.values(id.landing.rows)) expect(screen.queryByText(t)).not.toBeInTheDocument();
    expect(screen.getByText(id.landing.storyTitle)).toBeInTheDocument();
    expect(screen.getByText(id.landing.howTitle)).toBeInTheDocument();
    for (const t of id.landing.trust) expect(screen.getByText(t)).toBeInTheDocument();
    expect(screen.queryByText(id.landing.customTitle)).not.toBeInTheDocument();
  });

  it("TC-LND-02 hides what has no data when everything is empty", async () => {
    installPublicApi({ store: { store_name: "Hachi & Lota" }, banners: [], tags: { featured: [], new: [], sale: [] } });
    await render_();
    expect(screen.getByText(id.ui.placeholderHeadline)).toBeInTheDocument();
    expect(screen.queryByText(id.landing.customTitle)).not.toBeInTheDocument();
    expect(screen.queryByText(id.landing.contactTitle)).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: id.landing.heroRegion })).not.toBeInTheDocument();
  });

  it("TC-LND-03 renders the slider when there are banners", async () => {
    installPublicApi({ banners: [publicBanner("1"), publicBanner("2")] });
    await render_();
    expect(screen.getByRole("region", { name: id.landing.heroRegion })).toBeInTheDocument();
    expect(screen.queryByText(id.ui.placeholderHeadline)).not.toBeInTheDocument();
    const imgs = document.querySelectorAll('section img[src*="b-1"], section img[src*="b-2"]');
    expect(imgs.length).toBe(2);
  });

  it("TC-LND-04 requests each row by tag with limit 8 and shows at most 8 cards", async () => {
    const { calls } = installPublicApi({ tags: { featured: products(10), new: products(2), sale: [] } });
    await render_();
    const rows = calls.filter((c) => c.path === "/products");
    expect(rows.map((c) => c.search).sort()).toEqual(["?tag=featured&limit=8", "?tag=new&limit=8", "?tag=sale&limit=8"].sort());
    const featured = screen.getByRole("region", { name: id.landing.rows.featured });
    expect(within(featured).getAllByRole("link").filter((l) => l.getAttribute("href")?.startsWith("/shop/"))).toHaveLength(8);
    const fresh = screen.getByRole("region", { name: id.landing.rows.new });
    expect(within(fresh).getAllByRole("heading", { level: 3 })).toHaveLength(2);
    expect(screen.queryByText(id.landing.rows.sale)).not.toBeInTheDocument();
    expect(within(featured).getByRole("link", { name: id.landing.seeAllLabel(id.landing.rows.featured) })).toHaveAttribute("href", "/shop?tag=featured");
    expect(within(featured).getByRole("link", { name: id.landing.seeAllLabel(id.landing.rows.featured) }).className).toContain("focus-visible:ring-2");
    expect(featured.querySelector("ul")!.className).toContain("contain-paint");
    expect(within(fresh).getByRole("link", { name: id.landing.seeAllLabel(id.landing.rows.new) })).toHaveAttribute("href", "/shop?tag=new");
  });

  it("TC-LND-05 has the trust strip, the story band with id about, and four numbered steps", async () => {
    installPublicApi();
    await render_();
    expect(screen.getByRole("region", { name: id.landing.trust.join(", ") })).toBeInTheDocument();
    const band = document.getElementById("about")!;
    expect(within(band).getByRole("heading", { level: 2, name: id.landing.storyTitle })).toBeInTheDocument();
    expect(within(band).getByText("Tentang kami")).toBeInTheDocument();
    const steps = document.querySelector("ol")!;
    expect(steps.children).toHaveLength(4);
    expect(within(steps as HTMLElement).getByText("Kami kemas")).toBeInTheDocument();
  });

  it("TC-LND-05 uses the default story text when the store has none", async () => {
    installPublicApi({ store: { ...publicStore, about: "  " } });
    await render_();
    expect(screen.getByText(id.landing.storyText)).toBeInTheDocument();
  });

  it("TC-LND-06 the custom hamper card opens WhatsApp with an encoded text, and hides without a number", async () => {
    installPublicApi();
    await render_();
    const cta = screen.getByRole("link", { name: id.landing.customCta });
    expect(cta.getAttribute("href")).toBe(`https://wa.me/6281234567890?text=${encodeURIComponent(id.landing.customMessage)}`);
    expect(cta).toHaveAttribute("target", "_blank");
    expect(cta).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("TC-LND-06 hides the card when the store has no WhatsApp number", async () => {
    installPublicApi({ store: { ...publicStore, whatsapp: null } });
    await render_();
    expect(screen.queryByText(id.landing.customTitle)).not.toBeInTheDocument();
  });

  it("TC-LND-07 shows only the contact links that exist", async () => {
    installPublicApi({ store: { ...publicStore, tokopedia: null, shopee: "https://shopee.co.id/hachi", instagram: "@hachi" } });
    await render_();
    const strip = screen.getByRole("region", { name: id.landing.contactTitle });
    expect(within(strip).getAllByRole("link").map((l) => l.textContent)).toEqual(["Shopee", "Instagram"]);
    for (const l of within(strip).getAllByRole("link")) expect(l).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("TC-LND-08 has one h1, h2 section titles in order, and named sections", async () => {
    installPublicApi({ banners: [publicBanner("1")], tags: { featured: products(2), new: products(1), sale: products(1) } });
    await render_();
    expect(screen.getAllByRole("heading", { level: 1, hidden: true })).toHaveLength(1);
    const h2 = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    const order = [id.landing.rows.featured, id.landing.storyTitle, id.landing.rows.new, id.landing.rows.sale, id.landing.howTitle, id.landing.customTitle];
    const positions = order.map((t) => h2.indexOf(t));
    expect(positions.every((p) => p >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("TC-LND-09 is static with a 60 second refresh and every call is cached by tag", async () => {
    const { calls } = installPublicApi({ tags: { featured: products(1), new: [], sale: [] } });
    await render_();
    expect(revalidate).toBe(60);
    expect(calls.length).toBeGreaterThanOrEqual(5);
    for (const c of calls) {
      expect(c.init.next?.revalidate).toBe(60);
      expect(c.init.next?.tags?.[0]).toMatch(/^(catalog|content)$/);
      expect(new Headers(c.init.headers).has("cookie")).toBe(false);
    }
    const byPath = Object.fromEntries(calls.map((c) => [c.path, c.init.next?.tags?.[0]]));
    expect(byPath["/banners"]).toBe("content");
    expect(byPath["/store"]).toBe("content");
    expect(byPath["/products"]).toBe("catalog");
  });

  it("TC-OLD-01 the old marketing page is gone and `/` is served by the (public) group", () => {
    const app = join(__dirname, "../app");
    expect(existsSync(join(app, "page.tsx"))).toBe(false);
    expect(existsSync(join(app, "(public)/page.tsx"))).toBe(true);
    const text = readFileSync(join(app, "(public)/page.tsx"), "utf8");
    expect(text).not.toContain("MarketingHomePage");
  });
});
