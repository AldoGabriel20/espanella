import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("next/navigation", async () => (await import("./fixtures/nav")).navigationMock());

import { ItemsPage } from "@/features/inventory/components/ItemsPage";
import { en } from "@/content/en";
import { fakeApi, json, withDefaults, type FakeApi } from "./fixtures/fake-api";
import { nav } from "./fixtures/nav";
import { envelope, errorBody, finished, finishedDetail, listOf, movement, rawAlcohol, rawBottle } from "./fixtures/inventory";

let api: FakeApi;

function renderPage(url = "/admin/items") {
  nav.url = url;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={client}>
      <ItemsPage />
    </QueryClientProvider>
  );
  return { user };
}

const table = () => screen.getByRole("table");
const findInTable = async (text: string) => within(await screen.findByRole("table")).findByText(text);
const listCalls = () => api.calls.filter((c) => c.method === "GET" && c.path === "/api/admin/items");

beforeEach(() => {
  api = withDefaults(fakeApi());
  vi.stubGlobal("fetch", api.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  nav.listeners.clear();
});

describe("list", () => {
  it("TC-LST-01 loads the Finished tab and shows a text Low badge", async () => {
    renderPage();
    await findInTable("Linen Spray 50ml");
    expect(listCalls()[0].search).toBe("?kind=finished&active=true&sort=name&limit=20&offset=0");
    const t = within(table());
    expect(t.getByText("LS-50")).toBeInTheDocument();
    expect(t.getByText(en.items.low)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: en.items.title })).toBeInTheDocument();
  });

  it("TC-LST-02 switches to Raw and shows cost only there", async () => {
    const { user } = renderPage();
    await findInTable("Linen Spray 50ml");
    expect(within(table()).queryByText(/Rp/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: en.items.raw }));
    await findInTable("Glass bottle 50ml");
    expect(nav.url).toBe("/admin/items?kind=raw");
    expect(listCalls().at(-1)?.search).toContain("kind=raw");
    expect(within(table()).getByText(/Rp\s?1\.501/)).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: en.items.raw })).toHaveAttribute("aria-selected", "true");
  });

  it("TC-LST-02 moves between tabs with the arrow keys", async () => {
    const { user } = renderPage();
    await findInTable("Linen Spray 50ml");
    screen.getByRole("tab", { name: en.items.finished }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: en.items.raw })).toHaveFocus();
    await waitFor(() => expect(nav.url).toContain("kind=raw"));
  });

  it("TC-LST-03 sends one debounced search and resets the page", async () => {
    const { user } = renderPage("/admin/items?page=3");
    await screen.findAllByText("Linen Spray 50ml");
    const before = listCalls().length;
    await user.type(screen.getByRole("searchbox", { name: en.items.search }), "lin");
    await waitFor(() => expect(nav.url).toBe("/admin/items?q=lin"), { timeout: 1500 });
    await waitFor(() => expect(listCalls().at(-1)?.search).toContain("q=lin"));
    expect(listCalls().slice(before).filter((c) => c.search.includes("q=")).length).toBe(1);
    expect(listCalls().at(-1)?.search).toContain("offset=0");
  });

  it("TC-LST-04 filters by status", async () => {
    const { user } = renderPage();
    await screen.findAllByText("Linen Spray 50ml");
    const select = screen.getByLabelText(en.items.activeFilter);
    await user.selectOptions(select, "false");
    await waitFor(() => expect(listCalls().at(-1)?.search).toContain("active=false"));
    await user.selectOptions(select, "all");
    await waitFor(() => expect(listCalls().at(-1)?.search).not.toContain("active="));
    expect(nav.url).toBe("/admin/items?active=all");
  });

  it("TC-LST-04 marks inactive rows", async () => {
    api.on("GET", "/api/admin/items", json(listOf([{ ...finished, is_active: false }])));
    renderPage("/admin/items?active=all");
    expect(await findInTable(en.items.inactive)).toBeInTheDocument();
  });

  it("TC-LST-05 pages with Previous and Next", async () => {
    api.on("GET", "/api/admin/items", ({ url }) => {
      const offset = Number(url.searchParams.get("offset"));
      const n = Math.min(20, 45 - offset);
      const rows = Array.from({ length: n }, (_, i) => ({ ...finished, id: `f-${offset + i}`, name: `Item ${offset + i}` }));
      return json(listOf(rows, 45, offset));
    });
    const { user } = renderPage();
    await screen.findByText("1-20 of 45");
    const prev = () => screen.getByRole("button", { name: en.items.previous });
    const next = () => screen.getByRole("button", { name: en.items.next });
    expect(prev()).toBeDisabled();
    await user.click(next());
    await screen.findByText("21-40 of 45");
    await user.click(next());
    await screen.findByText("41-45 of 45");
    expect(next()).toBeDisabled();
    await user.click(prev());
    await screen.findByText("21-40 of 45");
    expect(listCalls().map((c) => new URLSearchParams(c.search).get("offset"))).toEqual(expect.arrayContaining(["0", "20", "40"]));
  });

  it("TC-LST-06 shows a busy skeleton, then an empty state with a create action", async () => {
    api.on("GET", "/api/admin/items", json(listOf([])));
    renderPage();
    expect(screen.getByTestId("items-loading")).toHaveAttribute("aria-busy", "true");
    expect(await screen.findByText(en.items.emptyTitle)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: en.items.create }).length).toBeGreaterThan(0);
  });

  it("TC-LST-06 shows an error state with the request id and retries", async () => {
    let fail = true;
    api.on("GET", "/api/admin/items", () =>
      fail ? json(errorBody("internal_error", "boom", [], "r9"), 500) : json(listOf([finished]))
    );
    const { user } = renderPage();
    expect(await screen.findByText(en.items.errorTitle)).toBeInTheDocument();
    expect(screen.getByText("r9")).toBeInTheDocument();
    expect(screen.queryByText("boom")).not.toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: en.common.tryAgain }));
    await findInTable("Linen Spray 50ml");
  });

  it("TC-LST-07 opens the drawer from the URL and closes it", async () => {
    const { user } = renderPage("/admin/items?item=fin-1");
    const drawer = await screen.findByRole("dialog");
    expect(await within(drawer).findByRole("heading", { name: "Linen Spray 50ml" })).toBeInTheDocument();
    await user.click(within(drawer).getByRole("button", { name: en.common.close }));
    await waitFor(() => expect(nav.url).toBe("/admin/items"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("TC-LST-08 offers Produce on finished rows and not on raw rows", async () => {
    const { user } = renderPage();
    await findInTable("Linen Spray 50ml");
    const open = async (name: string) => {
      const trigger = within(table()).getByRole("button", { name: en.items.actionsFor(name) });
      trigger.focus();
      await user.keyboard("{Enter}");
      return screen.findByRole("menu");
    };
    let menu = await open("Linen Spray 50ml");
    for (const label of Object.values(en.items.menu)) expect(within(menu).getByRole("menuitem", { name: label })).toBeInTheDocument();
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("tab", { name: en.items.raw }));
    await findInTable("Glass bottle 50ml");
    menu = await open("Glass bottle 50ml");
    expect(within(menu).queryByRole("menuitem", { name: en.items.menu.produce })).not.toBeInTheDocument();
    expect(within(menu).getByRole("menuitem", { name: en.items.menu.adjust })).toBeInTheDocument();
  });
});

describe("drawer", () => {
  const drawer = async () => within(await screen.findByRole("dialog"));

  it("TC-DRW-01 shows details with the cost from the detail call", async () => {
    renderPage("/admin/items?item=fin-1");
    const d = await drawer();
    await d.findByText("LS-50");
    expect(d.getByText(/Rp\s?8\.450/)).toBeInTheDocument();
    expect(d.getByText("Room spray")).toBeInTheDocument();
    expect(d.getAllByRole("heading", { level: 2 })).toHaveLength(1);
  });

  it("TC-DRW-02 shows the recipe and used in", async () => {
    renderPage("/admin/items?item=fin-1");
    const d = await drawer();
    expect(await d.findByText(/Glass bottle 50ml: 1/)).toBeInTheDocument();
    expect(d.getByText(/Gift Box A × 2/)).toBeInTheDocument();
  });

  it("TC-DRW-02 shows no recipe or used-in sections for a raw item", async () => {
    api.on("GET", "/api/admin/items/raw-1", envelope(rawBottle));
    renderPage("/admin/items?item=raw-1");
    const d = await drawer();
    await d.findByText(en.drawer.locations);
    expect(d.queryByText(en.drawer.recipe)).not.toBeInTheDocument();
    expect(d.queryByText(en.drawer.usedIn)).not.toBeInTheDocument();
  });

  it("TC-DRW-03 warns about a missing recipe and disables Produce", async () => {
    api.on("GET", "/api/admin/items/fin-1", envelope({ ...finishedDetail, recipe: [], recipe_cost_warning: true, unit_cost: 0 }));
    renderPage("/admin/items?item=fin-1");
    const d = await drawer();
    expect(await d.findByText(new RegExp(en.drawer.recipeWarning))).toBeInTheDocument();
    expect(d.getByRole("button", { name: en.items.menu.produce })).toBeDisabled();
  });

  it("TC-DRW-04 shows rack chips when sent and a message when not", async () => {
    api.on("GET", "/api/admin/items/fin-1", envelope({ ...finishedDetail, locations: [{ rack_code: "A", row_no: 1 }] }));
    const first = renderPage("/admin/items?item=fin-1");
    expect(await (await drawer()).findByText("A1")).toBeInTheDocument();
    void first;
  });

  it("TC-DRW-04 shows a message when locations are missing", async () => {
    renderPage("/admin/items?item=fin-1");
    expect(await (await drawer()).findByText(en.drawer.noLocations)).toBeInTheDocument();
  });

  it("TC-DRW-05 shows recent history with the admin name and a plain-text reference", async () => {
    api.on(
      "GET",
      "/api/admin/items/fin-1/stock-movements",
      envelope([{ ...movement, ref: { type: "batch", id: "b1", label: "Batch 19 Dec" } }], { limit: 10, next_cursor: null })
    );
    renderPage("/admin/items?item=fin-1");
    const d = await drawer();
    expect(await d.findByText(/Rina/)).toBeInTheDocument();
    expect(d.getByText(/Batch 19 Dec/)).toBeInTheDocument();
    expect(d.getByText("-12")).toBeInTheDocument();
    expect(d.getByText("order pack")).toBeInTheDocument();
    expect(api.calls.find((c) => c.path.endsWith("/stock-movements"))?.search).toBe("?limit=10");
    expect(d.queryByRole("link", { name: /Batch/ })).not.toBeInTheDocument();
  });

  it("TC-DRW-05 shows an empty history message", async () => {
    api.on("GET", /stock-movements/, envelope([], { limit: 10, next_cursor: null }));
    renderPage("/admin/items?item=fin-1");
    expect(await (await drawer()).findByText(en.drawer.historyEmpty)).toBeInTheDocument();
  });

  it("TC-DRW-05 keeps the drawer when only history fails", async () => {
    api.on("GET", /stock-movements/, json(errorBody("internal_error", "x"), 500));
    renderPage("/admin/items?item=fin-1");
    const d = await drawer();
    expect(await d.findByText(en.drawer.historyError)).toBeInTheDocument();
    expect(d.getByText("LS-50")).toBeInTheDocument();
  });

  it("shows an error with retry when the item cannot be loaded", async () => {
    api.on("GET", "/api/admin/items/fin-1", json(errorBody("internal_error", "x", [], "r7"), 500));
    renderPage("/admin/items?item=fin-1");
    const d = await drawer();
    expect(await d.findByText(en.drawer.loadError)).toBeInTheDocument();
    expect(d.getByText("r7")).toBeInTheDocument();
    expect(d.getByRole("button", { name: en.common.tryAgain })).toBeInTheDocument();
  });
});

// keep unused fixture imports honest
void rawAlcohol;
void finishedDetail;
