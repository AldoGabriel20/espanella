import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const nav = vi.hoisted(() => ({ pathname: "/shop" }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));
vi.mock("@/components/layout/PublicFooter", () => ({ PublicFooter: () => <footer>footer</footer> }));

import { CartDrawer } from "@/components/layout/CartDrawer";
import { PublicFooter as RealFooterType } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import PublicLayout from "@/app/(public)/layout";
import { CartProvider, useCart } from "@/features/cart/CartProvider";
import { STORAGE_KEY } from "@/features/cart/cart";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { id } from "@/content/id";
import { json } from "./fixtures/fake-api";
import { publicStore } from "./fixtures/products";

void RealFooterType;

const WA = "081234567890";
const lineOf = (n: number, over: Record<string, unknown> = {}) => ({
  product_id: `p-${n}`, slug: `s-${n}`, name: `Produk ${n}`, unit_price: 100000, image_url: null, quantity: 1, max_quantity: 3, ...over,
});

function seed(lines: unknown[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
}

let meBody: Response | Error;

function Harness({ whatsapp = WA }: { whatsapp?: string | null }) {
  return (
    <ThemeProvider>
      <CartProvider>
        <PublicHeader whatsapp={whatsapp} />
        <CartDrawer />
        <main id="content" tabIndex={-1}>
          <button>page button</button>
        </main>
      </CartProvider>
    </ThemeProvider>
  );
}

beforeEach(() => {
  nav.pathname = "/shop";
  window.localStorage.clear();
  meBody = json({ error: { code: "unauthenticated" } }, 401);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/auth/me") {
        if (meBody instanceof Error) throw meBody;
        return meBody.clone();
      }
      return json({}, 404);
    })
  );
  window.matchMedia = vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
});
afterEach(() => vi.unstubAllGlobals());

describe("header", () => {
  it("TC-HDR-01 the skip link is first in the tab order and targets main", async () => {
    const user = userEvent.setup();
    const el = await PublicLayout({ children: <p>content</p> });
    render(el);
    await user.tab();
    const skip = screen.getByRole("link", { name: id.public.skip });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute("href", "#content");
    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "content");
    expect(main).toHaveAttribute("tabindex", "-1");
  });

  it("TC-HDR-02 turns solid after 8 px of scroll and back", async () => {
    render(<Harness />);
    const header = screen.getByRole("banner");
    expect(header).toHaveAttribute("data-scrolled", "false");
    expect(header.className).toContain("bg-transparent");
    const add = vi.spyOn(window, "addEventListener");
    for (const [y, expected] of [[4, "false"], [12, "true"], [0, "false"]] as const) {
      Object.defineProperty(window, "scrollY", { value: y, configurable: true });
      act(() => window.dispatchEvent(new Event("scroll")));
      expect(header).toHaveAttribute("data-scrolled", expected);
    }
    expect(header.className).toMatch(/h-14/);
    expect(header.className).toMatch(/lg:h-\[72px\]/);
    add.mockRestore();
  });

  it("TC-HDR-02 uses a passive scroll listener and removes it", () => {
    const add = vi.spyOn(window, "addEventListener");
    const remove = vi.spyOn(window, "removeEventListener");
    const view = render(<Harness />);
    expect(add).toHaveBeenCalledWith("scroll", expect.any(Function), { passive: true });
    view.unmount();
    expect(remove).toHaveBeenCalledWith("scroll", expect.any(Function));
  });

  it("TC-HDR-03 has labelled navigation with the current page and a WhatsApp link", () => {
    render(<Harness />);
    const nav = screen.getByRole("navigation", { name: id.public.mainNav, hidden: true });
    const links = within(nav).getAllByRole("link", { hidden: true });
    expect(links.map((l) => l.textContent)).toEqual([id.public.nav.shop, id.public.nav.hampers, id.public.nav.custom, id.public.nav.about]);
    expect(within(nav).getByText(id.public.nav.shop, { selector: "a" })).toHaveAttribute("aria-current", "page");
    const custom = within(nav).getByText(id.public.nav.custom);
    expect(custom).toHaveAttribute("target", "_blank");
    expect(custom).toHaveAttribute("rel", "noopener noreferrer");
    expect(custom.getAttribute("href")).toMatch(/^https:\/\/wa\.me\/6281234567890\?text=/);
    expect(within(nav).getByText(id.public.nav.about)).toHaveAttribute("href", "/#about");
  });

  it("TC-HDR-03 leaves out Pesan Khusus without a store number", () => {
    render(<Harness whatsapp={null} />);
    expect(screen.queryByText(id.public.nav.custom)).not.toBeInTheDocument();
  });

  it("TC-HDR-03 marks no link current on the landing page", () => {
    nav.pathname = "/";
    render(<Harness />);
    expect(document.querySelector('[aria-current="page"]')).toBeNull();
  });

  it.each([
    ["signed out", () => json({}, 401), id.public.login, "/login"],
    ["buyer", () => json({ data: { role: "buyer" } }), id.public.account, "/dashboard"],
    ["admin", () => json({ data: { role: "admin" } }), id.public.account, "/admin"],
    ["super", () => json({ data: { role: "super" } }), id.public.account, "/admin"],
    ["network error", () => new TypeError("fetch failed"), id.public.login, "/login"],
  ] as const)("TC-HDR-04 account link for %s", async (_n, make, label, href) => {
    meBody = make();
    render(<Harness />);
    await waitFor(() => expect(screen.getAllByRole("link", { name: label, hidden: true }).some((a) => a.getAttribute("href") === href)).toBe(true));
    expect((fetch as ReturnType<typeof vi.fn>).mock.calls.filter((c) => c[0] === "/api/auth/me")).toHaveLength(1);
  });

  it("TC-HDR-05 shows the cart count and name", async () => {
    seed([lineOf(1, { quantity: 2 }), lineOf(2, { quantity: 1 })]);
    render(<Harness />);
    const btn = await screen.findByRole("button", { name: id.public.cartLabel(3) });
    expect(btn).toHaveTextContent("3");
  });

  it("TC-HDR-05 shows no number for an empty cart and 99+ above 99", async () => {
    const view = render(<Harness />);
    const btn = await screen.findByRole("button", { name: id.public.cartLabel(0) });
    expect(btn).not.toHaveTextContent(/\d/);
    view.unmount();
    seed(Array.from({ length: 5 }, (_, i) => lineOf(i, { quantity: 30, max_quantity: null })).map((l) => ({ ...l, quantity: 25 })));
    render(<Harness />);
    expect(await screen.findByRole("button", { name: id.public.cartLabel(125) })).toHaveTextContent("99+");
  });

  it("TC-HDR-06 has the theme toggle on desktop and inside the mobile menu", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    expect(screen.getAllByRole("button", { name: new RegExp(`^${id.theme.label}`), hidden: true })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: id.public.menu }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: new RegExp(`^${id.theme.label}`) })).toBeInTheDocument();
  });
});

describe("mobile menu", () => {
  it("TC-MNU-01 opens, traps focus, closes with Escape and returns focus", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const opener = screen.getByRole("button", { name: id.public.menu });
    await user.click(opener);
    const dialog = await screen.findByRole("dialog", { name: id.public.menuTitle });
    expect(within(dialog).getAllByRole("link").length).toBeGreaterThanOrEqual(4);
    for (let i = 0; i < 15; i++) await user.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("TC-MNU-02 closes when a link is clicked", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: id.public.menu }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("link", { name: id.public.nav.shop }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("TC-MNU-03 locks the page scroll while open", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: id.public.menu }));
    await screen.findByRole("dialog");
    expect(document.body.style.pointerEvents).toBe("none");
    expect(document.body.hasAttribute("data-scroll-locked")).toBe(true);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(document.body.hasAttribute("data-scroll-locked")).toBe(false));
  });

  it("TC-HIS-01 Back closes the menu", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: id.public.menu }));
    await screen.findByRole("dialog");
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("cart provider", () => {
  function Probe() {
    const c = useCart();
    return (
      <div>
        <span data-testid="count">{c.count}</span>
        <button onClick={() => c.add({ product_id: "p-1", slug: "s", name: "N", unit_price: 5, image_url: null, max_quantity: null })}>add</button>
      </div>
    );
  }
  const view = () => render(<CartProvider><Probe /></CartProvider>);

  it("TC-CRT-02 restores the cart after a remount", async () => {
    const user = userEvent.setup();
    const first = view();
    await user.click(screen.getByText("add"));
    await waitFor(() => expect(window.localStorage.getItem(STORAGE_KEY)).toContain("p-1"));
    first.unmount();
    view();
    await waitFor(() => expect(screen.getByTestId("count")).toHaveTextContent("1"));
  });

  it.each(["{nope", '{"a":1}', '[{"product_id":1}]', JSON.stringify(Array.from({ length: 40 }, (_, i) => lineOf(i)))])(
    "TC-CRT-02 ignores bad stored data %#",
    async (raw) => {
      window.localStorage.setItem(STORAGE_KEY, raw);
      view();
      await waitFor(() => expect(screen.getByTestId("count")).toHaveTextContent("0"));
    }
  );

  it("TC-CRT-02 follows a change made in another tab", async () => {
    view();
    await waitFor(() => expect(screen.getByTestId("count")).toHaveTextContent("0"));
    act(() => {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([lineOf(1, { quantity: 2 })]));
      window.dispatchEvent(new StorageEvent("storage", { key: STORAGE_KEY }));
    });
    expect(screen.getByTestId("count")).toHaveTextContent("2");
  });

  it("TC-CRT-02 works in memory when storage throws", async () => {
    const user = userEvent.setup();
    const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    view();
    await user.click(screen.getByText("add"));
    expect(screen.getByTestId("count")).toHaveTextContent("1");
    get.mockRestore();
    set.mockRestore();
  });

  it("throws a clear error outside the provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => render(<Probe />)).toThrow(/CartProvider/);
    spy.mockRestore();
  });
});

describe("cart drawer", () => {
  it("TC-CRT-04 opens from the cart button, focuses the heading, closes with Escape and returns focus", async () => {
    const user = userEvent.setup();
    seed([lineOf(1)]);
    render(<Harness />);
    const opener = await screen.findByRole("button", { name: id.public.cartLabel(1) });
    opener.focus();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: id.cart.title });
    await waitFor(() => expect(within(dialog).getByRole("heading", { name: id.cart.title })).toHaveFocus());
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("TC-CRT-05 changes quantity, removes a line and announces both", async () => {
    const user = userEvent.setup();
    seed([lineOf(1, { max_quantity: 3 }), lineOf(2, { unit_price: 25000, max_quantity: null })]);
    render(<Harness />);
    await user.click(await screen.findByRole("button", { name: id.public.cartLabel(2) }));
    const d = within(await screen.findByRole("dialog"));
    expect(d.getByText("Rp125.000")).toBeInTheDocument();
    const plus = d.getAllByRole("button", { name: id.ui.qtyIncrease })[0];
    await user.click(plus);
    await user.click(plus);
    expect(d.getAllByRole("textbox", { name: id.ui.qty })[0]).toHaveValue("3");
    expect(plus).toBeDisabled();
    expect(d.getByText(id.ui.onlyLeft(3))).toBeInTheDocument();
    expect(d.getByText("Rp325.000")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: id.public.cartLabel(4), hidden: true })).toBeInTheDocument();
    expect(d.getAllByRole("status").some((s) => s.textContent === id.cart.updated("Produk 1", 3))).toBe(true);

    await user.click(d.getByRole("button", { name: id.cart.remove("Produk 2") }));
    expect(d.queryByText("Produk 2")).not.toBeInTheDocument();
    expect(d.getAllByRole("status").some((s) => s.textContent === id.cart.removed("Produk 2"))).toBe(true);
  });

  it("TC-CRT-06 shows an empty state with a link to the shop", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(await screen.findByRole("button", { name: id.public.cartLabel(0) }));
    const d = within(await screen.findByRole("dialog"));
    expect(d.getByText(id.cart.empty)).toBeInTheDocument();
    await user.click(d.getByRole("link", { name: id.cart.shop }));
    expect(d.queryByRole("button", { name: id.cart.checkout })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("TC-CRT-07 the checkout button is disabled and explained", async () => {
    const user = userEvent.setup();
    seed([lineOf(1)]);
    render(<Harness />);
    await user.click(await screen.findByRole("button", { name: id.public.cartLabel(1) }));
    const d = within(await screen.findByRole("dialog"));
    const checkout = d.getByRole("button", { name: id.cart.checkout });
    expect(checkout).toBeDisabled();
    expect(checkout).toHaveAttribute("aria-describedby", "checkout-soon");
    expect(d.getByText(id.cart.checkoutSoon)).toHaveAttribute("id", "checkout-soon");
    await user.click(checkout);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("TC-CRT-08 shows the placeholder for a line without an image", async () => {
    const user = userEvent.setup();
    seed([lineOf(1, { image_url: null }), lineOf(2, { image_url: "https://storage.test/a.jpg" })]);
    render(<Harness />);
    await user.click(await screen.findByRole("button", { name: id.public.cartLabel(2) }));
    const d = within(await screen.findByRole("dialog"));
    expect(d.getByRole("img", { name: "Produk 1" })).toBeInTheDocument();
    expect(document.querySelectorAll('[role="dialog"] img[src="https://storage.test/a.jpg"]')).toHaveLength(1);
  });

  it("TC-DRW-03 focus returns to the cart button after the menu and the drawer", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: id.public.menu }));
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    const cartBtn = screen.getByRole("button", { name: id.public.cartLabel(0) });
    await user.click(cartBtn);
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(cartBtn).toHaveFocus());
    expect(document.body).not.toHaveFocus();
  });

  it("TC-HIS-01 Back closes the drawer", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: id.public.cartLabel(0) }));
    await screen.findByRole("dialog");
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("footer", () => {
  async function renderFooter(response: Response | Error, backendFetch = vi.fn()) {
    vi.stubEnv("BACKEND_URL", "http://backend.test");
    vi.stubEnv("INTERNAL_KEY", "test-internal-key");
    backendFetch.mockImplementation(async () => {
      if (response instanceof Error) throw response;
      return response;
    });
    vi.stubGlobal("fetch", backendFetch);
    vi.resetModules();
    const { PublicFooter } = await vi.importActual<{ PublicFooter: () => Promise<React.ReactElement> }>("@/components/layout/PublicFooter");
    render(await PublicFooter());
    return backendFetch;
  }

  it("TC-FTR-01 shows contact, links and the year, and hides missing links", async () => {
    await renderFooter(json({ data: { ...publicStore, bank_name: "BCA", bank_account: "1234567890", account_name: "X" } }));
    const f = within(screen.getByRole("contentinfo"));
    expect(f.getByText("Hachi & Lota")).toBeInTheDocument();
    expect(f.getByText("halo@example.com")).toHaveAttribute("href", "mailto:halo@example.com");
    expect(f.getByText("021 1234567")).toHaveAttribute("href", "tel:0211234567");
    expect(f.getByText("WhatsApp")).toHaveAttribute("href", "https://wa.me/6281234567890");
    expect(f.getByText("Instagram")).toHaveAttribute("href", "https://instagram.com/hachiandlota");
    expect(f.getByText("Shopee")).toHaveAttribute("href", "https://shopee.co.id/hachi");
    expect(f.queryByText("TikTok")).not.toBeInTheDocument();
    expect(f.queryByText("Tokopedia")).not.toBeInTheDocument();
    expect(f.getByText("Jl. Mawar 1, Jakarta")).toBeInTheDocument();
    expect(f.getByText(id.footer.rights(new Date().getFullYear()))).toBeInTheDocument();
    expect(screen.getByRole("contentinfo").textContent).not.toMatch(/BCA|1234567890/);
    for (const a of f.getAllByRole("link").filter((l) => l.getAttribute("target"))) expect(a).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("TC-FTR-01 drops unsafe links", async () => {
    await renderFooter(json({ data: { ...publicStore, shopee: "javascript:alert(1)", tokopedia: "http://insecure.example", instagram: "bad handle!", email: "not-an-email" } }));
    const f = within(screen.getByRole("contentinfo"));
    expect(f.queryByText("Shopee")).not.toBeInTheDocument();
    expect(f.queryByText("Tokopedia")).not.toBeInTheDocument();
    expect(f.queryByText("Instagram")).not.toBeInTheDocument();
    expect(f.queryByText("not-an-email")).not.toBeInTheDocument();
  });

  it.each([
    ["a 500", () => json({}, 500)],
    ["bad JSON", () => new Response("<html>", { status: 200 })],
    ["a network error", () => new TypeError("fetch failed")],
    ["a wrong shape", () => json({ data: { nope: 1 } })],
  ])("TC-FTR-02 falls back to defaults after %s", async (_n, make) => {
    await renderFooter(make());
    const f = within(screen.getByRole("contentinfo"));
    expect(f.getByText("Hachi & Lota")).toBeInTheDocument();
    expect(f.getByText(id.footer.defaultTagline)).toBeInTheDocument();
    expect(f.getByRole("link", { name: id.public.nav.shop })).toHaveAttribute("href", "/shop");
  });

  it("TC-FTR-03 calls the public store route with the internal key and the cache settings, and no cookie", async () => {
    const spy = await renderFooter(json({ data: publicStore }));
    expect(spy).toHaveBeenCalledTimes(1);
    const [url, init] = spy.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/public/store");
    const h = new Headers(init.headers);
    expect(h.get("x-internal-key")).toBe("test-internal-key");
    expect(h.has("authorization")).toBe(false);
    expect(h.has("cookie")).toBe(false);
    expect(init.next).toEqual({ revalidate: 60, tags: ["content"] });
    expect(init.cache).toBeUndefined();
  });
});

describe("WhatsApp button", () => {
  it.each([
    ["081234567890", "https://wa.me/6281234567890"],
    ["+62 812-3456-7890", "https://wa.me/6281234567890"],
    ["6281234567890", "https://wa.me/6281234567890"],
  ])("TC-WA-01 links %s to %s", (n, href) => {
    render(<WhatsAppButton number={n} />);
    const a = screen.getByRole("link", { name: id.whatsapp.label });
    expect(a).toHaveAttribute("href", href);
    expect(a).toHaveAttribute("target", "_blank");
    expect(a).toHaveAttribute("rel", "noopener noreferrer");
    expect(a.className).toContain("h-14");
    expect(a.className).toContain("w-14");
    expect(a.className).toContain("bottom-24");
    expect(a.className).toContain("mb-[env(safe-area-inset-bottom)]");
  });

  it.each([null, "", "abc", "123"])("TC-WA-01 renders nothing for %j", (n) => {
    const { container } = render(<WhatsAppButton number={n} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("layout", () => {
  it("TC-LAY-01 has the language, one banner, one main, one footer and a labelled nav", async () => {
    const el = await PublicLayout({ children: <p>hi</p> });
    const { container } = render(el);
    expect(container.querySelector('[lang="id"]')).toBeTruthy();
    expect(screen.getAllByRole("banner")).toHaveLength(1);
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getAllByRole("contentinfo")).toHaveLength(1);
    expect(screen.getByRole("navigation", { name: id.public.mainNav, hidden: true })).toBeInTheDocument();
  });

  it("TC-LAY-01 passes the store WhatsApp number on and renders even when the store call fails", async () => {
    (fetch as ReturnType<typeof vi.fn>).mockImplementation(async () => json({}, 500));
    const el = await PublicLayout({ children: <p>hi</p> });
    render(el);
    expect(screen.getByText("hi")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: id.whatsapp.label })).not.toBeInTheDocument();
    expect(screen.queryByText(id.public.nav.custom)).not.toBeInTheDocument();
  });
});
