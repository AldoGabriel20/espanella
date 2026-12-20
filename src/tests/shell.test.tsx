import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

vi.mock("next/navigation", async () => (await import("./fixtures/nav")).navigationMock());
vi.mock("@/lib/auth/session", () => ({
  requireSession: vi.fn(),
  requireAdmin: vi.fn(),
}));

import { nav } from "./fixtures/nav";
import { requireSession } from "@/lib/auth/session";
import DashboardLayout from "@/app/(dashboard)/layout";
import AccountLayout from "@/app/(account)/layout";
import { AppShell } from "@/components/layout/AppShell";
import { Breadcrumbs, crumbsFor } from "@/components/layout/Breadcrumbs";
import { SIDEBAR_KEY, Sidebar } from "@/components/layout/Sidebar";
import { flatNav, isActive, navFor, tabsFor } from "@/components/layout/nav-config";
import { ConfirmProvider, useConfirm } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { PageHeader } from "@/components/ui/page-header";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { en } from "@/content/en";
import type { UserRole } from "@/types";

const SRC = join(__dirname, "..");
const at = (path: string) => {
  nav.pathname = path;
  nav.url = path;
};

beforeEach(() => {
  window.localStorage.clear();
  at("/admin");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const shell = (role: UserRole, children: React.ReactNode = <p>page</p>, title?: string) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AppShell role={role} userName="Ana Budi" title={title}>
        {children}
      </AppShell>
    </QueryClientProvider>
  );

/** Every page.tsx under src/app as a URL, with route groups and the (list) group removed. */
function pageUrls(dir = join(SRC, "app"), prefix = ""): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return pageUrls(p, /^\(.*\)$/.test(name) ? prefix : `${prefix}/${name}`);
    return name === "page.tsx" ? [prefix || "/"] : [];
  });
}

describe("roles and menu", () => {
  it("TC-ROL-01 gives each role its own menu", () => {
    const names = (r: UserRole) => navFor(r).map((g) => [g.label, g.items.map((i) => i.title)]);
    expect(names("buyer")).toEqual([[null, ["Dashboard", "Belanja", "Orders"]]]);
    expect(flatNav("buyer").map((i) => i.href)).toEqual(["/dashboard", "/shop", "/orders"]);
    const admin = names("admin");
    expect(admin.map((g) => g[0])).toEqual([null, "Sell", "Catalog", "Money", "Team", "Site"]);
    expect(admin[1][1]).toEqual(["Orders", "Custom requests", "Fulfillment", "Imports"]);
    expect(admin[2][1]).toEqual(["Products", "Items", "Stock", "Racks"]);
    expect(names("super").map((g) => g[0])).toEqual([null, "Sell", "Catalog", "Money", "Team", "Site", "Admin"]);
    expect(flatNav("buyer").some((i) => i.href.startsWith("/admin"))).toBe(false);
  });

  it("TC-ROL-02 every menu entry has a page", () => {
    const pages = new Set(pageUrls());
    for (const role of ["buyer", "admin", "super"] as const) {
      for (const e of flatNav(role)) expect(pages.has(e.href), `${e.href} has no page`).toBe(true);
    }
  });

  it("TC-ROL-03 the layouts pass the real role to the shell", async () => {
    for (const role of ["buyer", "admin", "super"] as const) {
      vi.mocked(requireSession).mockResolvedValue({ id: "u", name: "Ana", email: "a@x", role, createdAt: "", updatedAt: "" });
      for (const Layout of [DashboardLayout, AccountLayout]) {
        const el = (await Layout({ children: null })) as React.ReactElement<{ role: string }>;
        expect(el.type).toBe(AppShell);
        expect(el.props.role).toBe(role);
      }
    }
  });

  it("TC-ROL-04 a buyer on an admin URL is still sent away by the server (session tests), and the menu has no admin link", () => {
    shell("buyer");
    expect(document.querySelector('a[href^="/admin"]')).toBeNull();
    expect(existsSync(join(SRC, "tests/session.test.ts"))).toBe(true);
  });
});

describe("active state", () => {
  it("TC-SID-05 marks the right entry", () => {
    expect(isActive("/admin/products/new", "/admin/products")).toBe(true);
    expect(isActive("/admin/items", "/admin/items")).toBe(true);
    expect(isActive("/admin/items", "/admin")).toBe(false);
    expect(isActive("/admin", "/admin")).toBe(true);
    expect(isActive("/admin/productsX", "/admin/products")).toBe(false);
    expect(isActive("/dashboard/x", "/dashboard")).toBe(false);
  });
});

describe("sidebar", () => {
  it("TC-SID-01 has a named nav, group headings and the current page", () => {
    at("/admin/products");
    render(<Sidebar role="admin" />);
    const navEl = screen.getByRole("navigation", { name: "Admin" });
    expect(within(navEl).getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Sell", "Catalog", "Money", "Team", "Site"]);
    expect(within(navEl).getByRole("link", { name: "Products" })).toHaveAttribute("aria-current", "page");
    expect(within(navEl).getByRole("link", { name: "Items" })).not.toHaveAttribute("aria-current");
  });

  it("TC-SID-02 collapses to icons, keeps names and tooltips, and remembers the choice", async () => {
    const user = userEvent.setup();
    const a = render(<Sidebar role="admin" />);
    const aside = () => document.querySelector("aside")!;
    expect(aside().className).toContain("w-[248px]");
    const toggle = screen.getByRole("button", { name: en.shell.toggleSidebar });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await user.click(toggle);
    expect(aside().className).toContain("w-[72px]");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "Orders" })).toHaveAttribute("title", "Orders");
    expect(screen.queryAllByRole("heading")).toHaveLength(0);
    expect(window.localStorage.getItem(SIDEBAR_KEY)).toBe("1");
    a.unmount();
    render(<Sidebar role="admin" />);
    await waitFor(() => expect(document.querySelector("aside")!.className).toContain("w-[72px]"));
  });

  it("TC-SID-03 works in memory when storage throws", async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<Sidebar role="admin" />);
    const toggle = screen.getByRole("button", { name: en.shell.toggleSidebar });
    await user.click(toggle);
    expect(document.querySelector("aside")!.className).toContain("w-[72px]");
    await user.click(toggle);
    expect(document.querySelector("aside")!.className).toContain("w-[248px]");
  });

  it("TC-SID-04 every link and the toggle are reachable with Tab, in order", async () => {
    const user = userEvent.setup();
    render(<Sidebar role="admin" />);
    const expected = [...flatNav("admin").map((e) => e.title), en.shell.toggleSidebar];
    const seen: string[] = [];
    for (let i = 0; i < expected.length; i++) {
      await user.tab();
      seen.push(document.activeElement!.getAttribute("aria-label") ?? document.activeElement!.textContent ?? "");
    }
    expect(seen).toEqual(expected);
    expect(screen.getByRole("link", { name: "Orders" }).className).toContain("focus-visible:ring-2");
  });
});

describe("shell", () => {
  it("TC-SID-06 has one header, one main and two named navs, and the admin shell is marked", () => {
    const { container } = shell("admin");
    expect(screen.getAllByRole("banner")).toHaveLength(1);
    expect(screen.getAllByRole("main")).toHaveLength(1);
    const navs = screen.getAllByRole("navigation").map((n) => n.getAttribute("aria-label"));
    expect(navs.sort()).toEqual([en.shell.adminMenu, en.shell.breadcrumb, en.shell.primaryNav].sort());
    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveAttribute("data-area", "admin");
    expect(root).toHaveAttribute("lang", "en");
  });

  it("TC-ROL-03 a buyer shell is not the admin area", () => {
    const { container } = shell("buyer");
    expect(container.firstElementChild).toHaveAttribute("data-area", "buyer");
  });

  it("TC-UI-02 the skip link comes first and targets the main content", async () => {
    const user = userEvent.setup();
    shell("admin");
    await user.tab();
    const skip = document.activeElement as HTMLAnchorElement;
    expect(skip).toHaveAttribute("href", "#main");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
  });

  it("TC-HDR-01 the page header wraps its action and keeps one h1", () => {
    const { container } = render(<PageHeader title="Items" description="Help" action={<button>Add</button>} />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(container.firstElementChild!.className).toContain("flex-wrap");
    expect(screen.getByText("Help")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
  });
});

describe("phone tab bar", () => {
  const bar = () => screen.getByRole("navigation", { name: en.shell.primaryNav });

  it("TC-TAB-01 shows four tabs and More with the current tab marked", () => {
    at("/admin/orders");
    shell("admin");
    const items = Array.from(bar().querySelectorAll("a, button"));
    const labels = items.map((e) => e.textContent);
    expect(labels).toEqual(["Dashboard", "Orders", "Fulfillment", "Stock", en.shell.more]);
    expect(within(bar()).getByRole("link", { name: "Orders" })).toHaveAttribute("aria-current", "page");
    expect(bar().className).toContain("env(safe-area-inset-bottom)");
    expect(bar().className).toContain("md:hidden");
    for (const el of items) expect(el.className).toContain("min-h-14"); // 56 px
  });

  it("TC-TAB-02 More lists the rest, closes on a choice, and Escape returns focus to it", async () => {
    const user = userEvent.setup();
    shell("admin");
    const more = within(bar()).getByRole("button", { name: en.shell.more });
    await user.click(more);
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getAllByRole("link").map((l) => l.textContent)).toEqual(["Custom requests", "Imports", "Products", "Items", "Racks", "Financial", "Tasks", "Reminders", "Content"]);
    expect(tabsFor("admin").more).toHaveLength(9);
    await user.click(within(sheet).getByRole("link", { name: "Content" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(more);
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(more).toHaveFocus());
  });

  it("TC-TAB-02 More is marked when the current page is inside it", () => {
    at("/admin/content");
    shell("admin");
    expect(within(bar()).getByRole("button", { name: en.shell.more })).toHaveAttribute("aria-current", "page");
  });

  it("TC-TAB-03 there is no hamburger menu left", () => {
    expect(existsSync(join(SRC, "components/layout/MobileNav.tsx"))).toBe(false);
    shell("admin");
    expect(screen.queryByRole("button", { name: /open menu/i })).not.toBeInTheDocument();
  });

  it("TC-TAB-04 a buyer sees the buyer entries and no More", () => {
    at("/dashboard");
    shell("buyer");
    expect(within(bar()).getAllByRole("link").map((l) => l.textContent)).toEqual(["Dashboard", "Belanja", "Orders"]);
    expect(within(bar()).queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("top bar", () => {
  it("TC-TOP-01 has the theme toggle, the page name, and a keyboard-friendly user menu with sign out", async () => {
    const user = userEvent.setup();
    at("/admin/items");
    shell("admin");
    const header = screen.getByRole("banner");
    expect(within(header).getByRole("button", { name: new RegExp(`^${"Tema"}`) })).toBeInTheDocument();
    expect(within(header).getByText("Items", { selector: "span.truncate" })).toBeInTheDocument();
    const menu = within(header).getByRole("button", { name: "User menu" });
    menu.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menuitem", { name: /sign out/i })).toBeInTheDocument();
    expect(screen.getByText("Ana Budi")).toBeInTheDocument();
  });
});

describe("breadcrumbs", () => {
  const trail = (path: string, title?: string) => {
    at(path);
    const { container } = render(<Breadcrumbs title={title} />);
    return container;
  };

  it("TC-BRD-01 builds the trail from the route; the last item is not a link", () => {
    const c = trail("/admin/products/new");
    const nav = screen.getByRole("navigation", { name: en.shell.breadcrumb });
    expect(Array.from(nav.querySelectorAll("li")).map((l) => l.textContent)).toEqual(["Admin", "Products", "New"]);
    expect(within(nav).getAllByRole("link").map((l) => l.getAttribute("href"))).toEqual(["/admin", "/admin/products"]);
    expect(c.querySelector('[aria-current="page"]')!.textContent).toBe("New");
    expect(crumbsFor("/admin/content").map((x) => x.label)).toEqual(["Admin", "Content"]);
    expect(crumbsFor("/admin").map((x) => x.label)).toEqual(["Admin"]);
  });

  it("TC-BRD-02 a dynamic segment is Detail, or the page title, and an id is never shown", () => {
    expect(crumbsFor("/admin/products/prod-1").map((x) => x.label)).toEqual(["Admin", "Products", "Detail"]);
    expect(crumbsFor("/admin/products/prod-1", "Claret").map((x) => x.label)).toEqual(["Admin", "Products", "Claret"]);
    trail("/admin/orders/3f2a9c10-aaaa");
    expect(screen.queryByText(/3f2a/)).not.toBeInTheDocument();
  });

  it("TC-BRD-03 an unknown segment is capitalised and the nav is labelled", () => {
    trail("/admin/some-new-page");
    expect(screen.getByText("Some new page")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeInTheDocument();
  });
});

type Row = { id: string; name: string; price: number; status: string };
const cols: Column<Row>[] = [
  { key: "name", header: "Name", cell: (r) => r.name, primary: true },
  { key: "price", header: "Price", cell: (r) => `Rp${r.price}`, numeric: true },
  { key: "status", header: "Status", cell: (r) => r.status },
];
const rows: Row[] = [
  { id: "1", name: "Claret", price: 100, status: "Live" },
  { id: "2", name: "Soap", price: 50, status: "Draft" },
  { id: "3", name: "Candle", price: 75, status: "Live" },
];
const table = (props: Partial<React.ComponentProps<typeof DataTable<Row>>> = {}) =>
  render(<DataTable label="Products" columns={cols} rows={rows} rowKey={(r) => r.id} {...props} />);

describe("DataTable", () => {
  it("TC-TBL-01 is a real table with column headers, a sticky header and right-aligned numbers", () => {
    table();
    const t = screen.getByRole("table", { name: "Products", hidden: true });
    const heads = within(t).getAllByRole("columnheader", { hidden: true });
    expect(heads.map((h) => h.textContent)).toEqual(["Name", "Price", "Status"]);
    for (const h of heads) {
      expect(h).toHaveAttribute("scope", "col");
      expect(h.className).toContain("sticky");
    }
    const price = within(t).getByText("Rp100");
    expect(price.className).toMatch(/text-right.*tabular-nums/);
    expect(within(t).getAllByRole("row", { hidden: true })[1].className).toContain("hover:bg-muted");
  });

  it("TC-TBL-02 shows loading, empty and error states", () => {
    const a = table({ loading: true });
    const t = screen.getByRole("table", { hidden: true });
    expect(t).toHaveAttribute("aria-busy", "true");
    expect(within(t).getAllByRole("columnheader", { hidden: true })).toHaveLength(3);
    expect(t.querySelectorAll("tbody tr").length).toBeGreaterThan(0);
    a.unmount();
    const b = table({ rows: [], empty: { title: "No products", action: <button>Create</button> } });
    expect(screen.getByText("No products")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create" })).toBeInTheDocument();
    b.unmount();
    const retry = vi.fn();
    table({ error: { requestId: "r-123", onRetry: retry } });
    expect(screen.getByRole("alert")).toHaveTextContent(`${en.table.requestId}: r-123`);
    screen.getByRole("button", { name: en.table.retry }).click();
    expect(retry).toHaveBeenCalled();
  });

  it("TC-TBL-03 cards mode stacks rows as cards under md, titled by the primary column", () => {
    table();
    const cards = document.querySelector('[data-view="cards"]')!;
    expect(cards.className).toContain("md:hidden");
    expect(document.querySelector('[data-view="table"]')!.className).toMatch(/hidden.*md:block/);
    const first = within(cards as HTMLElement).getAllByRole("listitem")[0];
    expect(first.querySelector("div.font-medium")!.textContent).toBe("Claret");
    expect(Array.from(first.querySelectorAll("dt")).map((d) => d.textContent)).toEqual(["Price", "Status"]);
    expect(Array.from(first.querySelectorAll("dd")).map((d) => d.textContent)).toEqual(["Rp100", "Live"]);
  });

  it("TC-TBL-04 scroll mode keeps the table in a focusable, labelled scroll region", () => {
    table({ mode: "scroll" });
    expect(document.querySelector('[data-view="cards"]')).toBeNull();
    const region = screen.getByRole("region", { name: "Products" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region.className).toContain("overflow-x-auto");
    expect(region.className).not.toContain("hidden");
    expect(within(region).getByRole("table")).toBeInTheDocument();
  });

  it("TC-TBL-05 renders row actions in both views, named by row", () => {
    table({ actions: (r) => <button aria-label={`Edit ${r.name}`}>Edit</button> });
    expect(screen.getAllByRole("button", { name: "Edit Claret", hidden: true })).toHaveLength(2); // table and card
    expect(screen.getAllByRole("button", { name: /^Edit /, hidden: true })).toHaveLength(6);
  });

  it("TC-TBL-06 shows script text as plain text and lets long strings wrap", () => {
    const evil: Row = { id: "x", name: "<script>alert(1)</script>", price: 1, status: "A".repeat(400) };
    const { container } = table({ rows: [evil] });
    expect(container.querySelector("script")).toBeNull();
    expect(screen.getAllByText("<script>alert(1)</script>").length).toBeGreaterThan(0);
    const longCell = screen.getAllByText("A".repeat(400))[0].closest("td")!;
    expect(longCell.className).toContain("[overflow-wrap:anywhere]");
  });

  it("TC-TBL-07 has an accessible name through a caption", () => {
    table();
    expect(screen.getByRole("table", { hidden: true }).querySelector("caption")).toHaveTextContent("Products");
  });
});

function ToastDemo({ opts }: { opts: Parameters<ReturnType<typeof useToast>["show"]>[0][] }) {
  const { show } = useToast();
  return <button onClick={() => opts.forEach(show)}>go</button>;
}
const withToasts = (opts: Parameters<typeof ToastDemo>[0]["opts"]) =>
  render(
    <ToastProvider>
      <ToastDemo opts={opts} />
    </ToastProvider>
  );

describe("Toast", () => {
  it("TC-TST-01 a success toast is polite and closes after 5 seconds", () => {
    vi.useFakeTimers();
    withToasts([{ kind: "success", title: "Saved" }]);
    act(() => screen.getByRole("button", { name: "go" }).click());
    const t = screen.getByRole("status");
    expect(t).toHaveTextContent("Saved");
    expect(t).toHaveAttribute("aria-live", "polite");
    act(() => void vi.advanceTimersByTime(4900));
    expect(screen.getByText("Saved")).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(200));
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("TC-TST-01 closing early clears the timer", () => {
    vi.useFakeTimers();
    withToasts([{ kind: "info", title: "FYI" }]);
    act(() => screen.getByRole("button", { name: "go" }).click());
    act(() => screen.getByRole("button", { name: en.toast.close }).click());
    expect(screen.queryByText("FYI")).not.toBeInTheDocument();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("TC-TST-02 an error toast is an alert, stays, and closes with its button", () => {
    vi.useFakeTimers();
    withToasts([{ kind: "error", title: "Failed", description: "Request ID r1" }]);
    act(() => screen.getByRole("button", { name: "go" }).click());
    expect(screen.getByRole("alert")).toHaveTextContent("Request ID r1");
    act(() => void vi.advanceTimersByTime(60_000));
    expect(screen.getByText("Failed")).toBeInTheDocument();
    act(() => screen.getByRole("button", { name: en.toast.close }).click());
    expect(screen.queryByText("Failed")).not.toBeInTheDocument();
  });

  it("TC-TST-03 shows at most three, oldest first out", () => {
    withToasts(Array.from({ length: 5 }, (_, i) => ({ kind: "error" as const, title: `T${i + 1}` })));
    act(() => screen.getByRole("button", { name: "go" }).click());
    expect(screen.getAllByRole("alert").map((a) => a.textContent?.match(/T\d/)?.[0])).toEqual(["T3", "T4", "T5"]);
  });

  it("TC-TST-04 sits bottom centre on phones, bottom right from md, above the tab bar", () => {
    withToasts([]);
    const region = screen.getByRole("region", { name: en.toast.region });
    expect(region.className).toMatch(/\bz-50\b/);
    expect(region.className).toContain("left-1/2");
    expect(region.className).toContain("md:right-4");
    expect(region.className).toContain("md:bottom-4");
    expect(region.className).toContain("env(safe-area-inset-bottom)");
  });

  it("TC-TST-05 the slide animation only applies when motion is allowed", () => {
    withToasts([{ kind: "info", title: "x" }]);
    act(() => screen.getByRole("button", { name: "go" }).click());
    const classes = screen.getByRole("status").className.split(/\s+/).filter((c) => /animate|slide|fade/.test(c));
    expect(classes.length).toBeGreaterThan(0);
    for (const c of classes) expect(c.startsWith("motion-safe:"), c).toBe(true);
  });

  it("TC-TST-06 outside the provider it throws in development and is a no-op in production", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useToast())).toThrow(/ToastProvider/);
    vi.stubEnv("NODE_ENV", "production");
    const { result } = renderHook(() => useToast());
    expect(() => result.current.show({ kind: "info", title: "x" })).not.toThrow();
  });
});

function ConfirmDemo({ onAnswer, opts }: { onAnswer: (v: boolean) => void; opts?: Parameters<ReturnType<typeof useConfirm>>[0] }) {
  const confirm = useConfirm();
  return (
    <>
      <button onClick={async () => onAnswer(await confirm(opts ?? { title: "Delete item?", description: "This cannot be undone.", confirmLabel: "Delete", destructive: true }))}>
        trigger
      </button>
      <button onClick={async () => onAnswer(await confirm({ title: "Second" }))}>second</button>
    </>
  );
}
const withConfirm = (onAnswer: (v: boolean) => void) =>
  render(
    <ConfirmProvider>
      <ConfirmDemo onAnswer={onAnswer} />
    </ConfirmProvider>
  );

describe("ConfirmDialog", () => {
  it("TC-CNF-01 resolves true on confirm, with a title, description and destructive style", async () => {
    const user = userEvent.setup();
    const answer = vi.fn();
    withConfirm(answer);
    await user.click(screen.getByRole("button", { name: "trigger" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete item?" });
    expect(dialog).toHaveAccessibleDescription("This cannot be undone.");
    const ok = within(dialog).getByRole("button", { name: "Delete" });
    expect(ok.className).toContain("bg-destructive");
    await user.click(ok);
    await waitFor(() => expect(answer).toHaveBeenCalledWith(true));
  });

  it("TC-CNF-02 Cancel, Escape and the close button all resolve false", async () => {
    const user = userEvent.setup();
    const answer = vi.fn();
    withConfirm(answer);
    for (const close of [
      async () => user.click(screen.getByRole("button", { name: en.confirm.cancel })),
      async () => user.keyboard("{Escape}"),
      async () => user.click(screen.getByRole("button", { name: "Close" })),
    ]) {
      answer.mockClear();
      await user.click(screen.getByRole("button", { name: "trigger" }));
      await screen.findByRole("dialog");
      await close();
      await waitFor(() => expect(answer).toHaveBeenCalledWith(false));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    }
  });

  it("TC-CNF-03 traps focus inside and returns it to the trigger", async () => {
    const user = userEvent.setup();
    withConfirm(vi.fn());
    const trigger = screen.getByRole("button", { name: "trigger" });
    await user.click(trigger);
    const dialog = await screen.findByRole("dialog");
    for (let i = 0; i < 5; i++) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
    }
    await user.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("TC-CNF-04 a second confirm answers the first with false and leaves nothing pending", async () => {
    const user = userEvent.setup();
    const answer = vi.fn();
    withConfirm(answer);
    await user.click(screen.getByRole("button", { name: "trigger" }));
    await screen.findByRole("dialog", { name: "Delete item?" });
    // The first dialog's overlay blocks the pointer, so call the second one by keyboard focus from outside the dialog.
    act(() => screen.getByRole("button", { name: "second", hidden: true }).click());
    await screen.findByRole("dialog", { name: "Second" });
    expect(answer).toHaveBeenNthCalledWith(1, false);
    await user.click(screen.getByRole("button", { name: en.confirm.confirm }));
    await waitFor(() => expect(answer).toHaveBeenNthCalledWith(2, true));
    expect(answer).toHaveBeenCalledTimes(2);
  });
});
