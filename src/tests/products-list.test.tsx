import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";

vi.mock("next/navigation", async () => (await import("./fixtures/nav")).navigationMock());

import { ProductsPage } from "@/features/products/components/ProductsPage";
import { en } from "@/content/en";
import { fakeApi, json, withProductDefaults, type FakeApi } from "./fixtures/fake-api";
import { nav } from "./fixtures/nav";
import { renderWithClient } from "./fixtures/render";
import { envelope, errorBody, listOf } from "./fixtures/inventory";
import { productDetail, productDetail2, productRow } from "./fixtures/products";

let api: FakeApi;
const listCalls = () => api.calls.filter((c) => c.method === "GET" && c.path === "/api/admin/products");
const table = () => screen.getByRole("table");
const findInTable = async (text: string | RegExp) => within(await screen.findByRole("table")).findByText(text);

function renderPage(url = "/admin/products") {
  nav.url = url;
  nav.pathname = "/admin/products";
  return renderWithClient(<ProductsPage />);
}

beforeEach(() => {
  api = withProductDefaults(fakeApi());
  vi.stubGlobal("fetch", api.fetch);
});
afterEach(() => {
  vi.unstubAllGlobals();
  nav.listeners.clear();
  nav.pushed.length = 0;
});

describe("products list", () => {
  it("TC-PLS-01 loads the default list", async () => {
    renderPage();
    await findInTable("CLARET");
    expect(listCalls()[0].search).toBe("?limit=20&offset=0");
    const t = within(table());
    expect(t.getByText("Rp 100.000")).toBeInTheDocument();
    expect(t.getByText("Rp 150.000").tagName).toBe("S");
    expect(t.getByText(en.products.tags.featured)).toBeInTheDocument();
    expect(t.getByText(en.products.tags.sale)).toBeInTheDocument();
    expect(t.getByText("Sold 42 of 200")).toBeInTheDocument();
    expect(t.getByRole("progressbar", { name: "Sold 42 of 200" })).toHaveAttribute("aria-valuenow", "21");
    expect(t.getByText("Sold 3")).toBeInTheDocument();
    expect(t.getAllByRole("progressbar")).toHaveLength(1);
    expect(t.getByRole("switch", { name: "Published: CLARET" })).toBeChecked();
    expect(t.getByRole("switch", { name: "Published: Soap" })).not.toBeChecked();
    expect(screen.getByRole("heading", { level: 1, name: en.products.title })).toBeInTheDocument();
  });

  it("TC-PLS-02 filters and searches through the URL", async () => {
    const { user } = renderPage();
    await findInTable("CLARET");
    await user.selectOptions(screen.getByLabelText(en.products.type), "single");
    await waitFor(() => expect(listCalls().at(-1)?.search).toContain("type=single"));
    await user.selectOptions(screen.getByLabelText(en.products.published), "false");
    await waitFor(() => expect(listCalls().at(-1)?.search).toContain("published=false"));
    await user.selectOptions(screen.getByLabelText(en.products.tag), "sale");
    await waitFor(() => expect(listCalls().at(-1)?.search).toContain("tag=sale"));
    expect(nav.url).toBe("/admin/products?type=single&published=false&tag=sale");

    const before = listCalls().length;
    await user.type(screen.getByRole("searchbox", { name: en.products.search }), "fin");
    await waitFor(() => expect(nav.url).toContain("q=fin"), { timeout: 1500 });
    await waitFor(() => expect(listCalls().at(-1)?.search).toContain("q=fin"));
    expect(listCalls().slice(before).filter((c) => c.search.includes("q=")).length).toBe(1);

    await user.selectOptions(screen.getByLabelText(en.products.type), "");
    await waitFor(() => expect(nav.url).not.toContain("type="));
  });

  it("TC-PLS-02 resets the page when a filter changes", async () => {
    const { user } = renderPage("/admin/products?page=3");
    await screen.findByRole("table").catch(() => undefined);
    await user.selectOptions(screen.getByLabelText(en.products.type), "hamper");
    await waitFor(() => expect(nav.url).toBe("/admin/products?type=hamper"));
  });

  it("TC-PLS-03 pages with Previous and Next", async () => {
    api.on("GET", "/api/admin/products", ({ url }) => {
      const offset = Number(url.searchParams.get("offset"));
      const n = Math.min(20, 45 - offset);
      return json({ data: Array.from({ length: n }, (_, i) => ({ ...productRow, id: `p-${offset + i}`, name: `Item ${offset + i}` })), meta: { total: 45, limit: 20, offset } });
    });
    const { user } = renderPage();
    await screen.findByText("1-20 of 45");
    const prev = () => screen.getByRole("button", { name: en.products.previous });
    const next = () => screen.getByRole("button", { name: en.products.next });
    expect(prev()).toBeDisabled();
    await user.click(next());
    await screen.findByText("21-40 of 45");
    await user.click(next());
    await screen.findByText("41-45 of 45");
    expect(next()).toBeDisabled();
    await user.click(prev());
    await screen.findByText("21-40 of 45");
  });

  it("TC-PLS-04 shows loading, empty and error states", async () => {
    api.on("GET", "/api/admin/products", json({ data: [], meta: { total: 0, limit: 20, offset: 0 } }));
    renderPage();
    expect(screen.getByTestId("products-loading")).toHaveAttribute("aria-busy", "true");
    expect(await screen.findByText(en.products.emptyTitle)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: en.products.create }).length).toBeGreaterThan(0);
  });

  it("TC-PLS-04 shows an error with the request id and retries", async () => {
    let fail = true;
    api.on("GET", "/api/admin/products", () => (fail ? json(errorBody("internal_error", "boom", [], "r9"), 500) : json({ data: [productRow], meta: { total: 1, limit: 20, offset: 0 } })));
    const { user } = renderPage();
    expect(await screen.findByText(en.products.errorTitle)).toBeInTheDocument();
    expect(screen.getByText("r9")).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: en.common.tryAgain }));
    await findInTable("CLARET");
  });
});

describe("publish switch", () => {
  const sw = (name: string) => within(table()).getByRole("switch", { name: en.products.publishedFor(name) });
  const writes = () => api.writes();

  it("TC-PLS-05 reads the product, then sends the full body with the flag on", async () => {
    api.on("PATCH", "/api/admin/products/prod-2", envelope({ ...productDetail2, is_published: true }));
    const { user } = renderPage();
    await findInTable("Soap");
    await user.click(sw("Soap"));
    await waitFor(() => expect(writes()).toHaveLength(1));
    const get = api.calls.findIndex((c) => c.method === "GET" && c.path === "/api/admin/products/prod-2");
    const patch = api.calls.findIndex((c) => c.method === "PATCH");
    expect(get).toBeGreaterThan(-1);
    expect(patch).toBeGreaterThan(get);
    expect(writes()[0].body).toEqual({
      type: "single", slug: "soap", name: "Soap", short_description: null, description: null, price: 25000, sale_price: null, tags: [],
      sales_quota: null, sort_order: 0, components: [{ item_id: "fin-1", qty: 1 }], is_published: true,
    });
  });

  it("TC-PLS-06 puts the switch back and shows the server message when rejected", async () => {
    api.on("PATCH", "/api/admin/products/prod-2", json(errorBody("unprocessable", "a product with no components cannot be published", [], "r2"), 422));
    const { user } = renderPage();
    await findInTable("Soap");
    await user.click(sw("Soap"));
    expect(await screen.findByText(/could not be changed.*no components/)).toBeInTheDocument();
    expect(screen.getByText("r2")).toBeInTheDocument();
    await waitFor(() => expect(sw("Soap")).not.toBeChecked());
  });

  it("TC-PLS-07 keeps every other field when unpublishing", async () => {
    api.on("PATCH", "/api/admin/products/prod-1", envelope({ ...productDetail, is_published: false }));
    const { user } = renderPage();
    await findInTable("CLARET");
    await user.click(sw("CLARET"));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toMatchObject({ is_published: false, sort_order: 10, sales_quota: 200, sale_price: 100000, tags: ["featured", "sale"] });
  });
});

describe("delete", () => {
  it("TC-PLS-08 explains, cancels, then deletes", async () => {
    api.on("DELETE", "/api/admin/products/prod-2", new Response(null, { status: 204 }));
    const { user } = renderPage();
    await findInTable("Soap");
    const open = async () => {
      const trigger = within(table()).getByRole("button", { name: en.items.actionsFor("Soap") });
      trigger.focus();
      await user.keyboard("{Enter}");
      await user.click(await screen.findByRole("menuitem", { name: en.common.delete }));
      return within(await screen.findByRole("dialog"));
    };
    let d = await open();
    expect(d.getByText(en.products.deleteText)).toBeInTheDocument();
    await user.click(d.getByRole("button", { name: en.common.cancel }));
    expect(api.writes()).toHaveLength(0);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    d = await open();
    await user.click(d.getByRole("button", { name: en.common.delete }));
    await waitFor(() => expect(api.writes()).toHaveLength(1));
    expect(api.writes()[0]).toMatchObject({ method: "DELETE", path: "/api/admin/products/prod-2" });
    expect(await screen.findByText(en.products.deleteDone("Soap"))).toBeInTheDocument();
  });
});

void listOf;
void productDetail;
