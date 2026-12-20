import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

vi.mock("next/navigation", async () => (await import("./fixtures/nav")).navigationMock());

import { ProductForm } from "@/features/products/components/ProductForm";
import { EditProductPage } from "@/features/products/components/EditProductPage";
import { en } from "@/content/en";
import { fakeApi, json, withProductDefaults, type FakeApi } from "./fixtures/fake-api";
import { nav } from "./fixtures/nav";
import { renderWithClient } from "./fixtures/render";
import { envelope, errorBody } from "./fixtures/inventory";
import { productDetail } from "./fixtures/products";

let api: FakeApi;
const t = en.productForm;
const writes = () => api.writes();
type User = ReturnType<typeof renderWithClient>["user"];

beforeEach(() => {
  api = withProductDefaults(fakeApi());
  vi.stubGlobal("fetch", api.fetch);
  nav.url = "/admin/products/new";
  nav.pathname = "/admin/products/new";
});
afterEach(() => {
  vi.unstubAllGlobals();
  nav.listeners.clear();
  nav.pushed.length = 0;
});

/** Fill the minimum for a valid new product. */
async function fillMinimum(user: User) {
  await user.type(screen.getByLabelText(/^Name/), "CLARET");
  await user.type(screen.getByLabelText(/^Price/), "150000");
  await user.click(screen.getByRole("button", { name: en.components.add }));
  const select = screen.getByLabelText(`${en.components.item} 1`);
  await waitFor(() => expect(within(select).getByRole("option", { name: "Linen Spray 50ml" })).toBeInTheDocument());
  await user.selectOptions(select, "Linen Spray 50ml");
}

const submitNew = (user: User) => user.click(screen.getByRole("button", { name: t.submitCreate }));

describe("create", () => {
  it("TC-PRF-01 creates a product with no image and goes to the edit page", async () => {
    api.on("POST", "/api/admin/products", envelope(productDetail), 201);
    const { user } = renderWithClient(<ProductForm />);
    await fillMinimum(user);
    await submitNew(user);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({
      method: "POST",
      path: "/api/admin/products",
      body: { type: "hamper", name: "CLARET", price: 150000, tags: [], sales_quota: null, sort_order: 0, components: [{ item_id: "fin-1", qty: 1 }], is_published: false },
    });
    expect("allow_without_image" in writes()[0].body).toBe(false);
    expect("slug" in writes()[0].body).toBe(false);
    await waitFor(() => expect(nav.pushed).toEqual(["/admin/products/prod-1?created=1"]));
    expect(screen.getByText(t.saveFirst)).toBeInTheDocument();
  });

  it("TC-PRF-02 validates, shows field errors and moves focus to the summary", async () => {
    const { user } = renderWithClient(<ProductForm />);
    await submitNew(user);
    const summary = (await screen.findByText(t.summary)).closest("[role=alert]") as HTMLElement;
    await waitFor(() => expect(summary).toHaveFocus());
    const name = screen.getByLabelText(/^Name/);
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name.getAttribute("aria-describedby")).toContain("product-name-error");
    expect(within(summary).getByText(t.errors.nameRequired)).toBeInTheDocument();
    expect(within(summary).getByText(t.errors.priceRequired)).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it("TC-PRF-02 rejects a negative-looking price and a 201 character name", async () => {
    const { user } = renderWithClient(<ProductForm />);
    fireEvent.change(screen.getByLabelText(/^Name/), { target: { value: "x".repeat(201) } });
    await user.type(screen.getByLabelText(/^Price/), "-5");
    // The money input drops the minus sign, so the price is 5 and valid.
    expect(screen.getByLabelText(/^Price/)).toHaveValue("5");
    await submitNew(user);
    expect(await screen.findByText(t.errors.nameTooLong, { selector: "p" })).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it("TC-PRF-03 checks the slug and leaves it out when empty", async () => {
    api.on("POST", "/api/admin/products", envelope(productDetail), 201);
    const { user } = renderWithClient(<ProductForm />);
    await fillMinimum(user);
    const slug = screen.getByLabelText(/^Slug/);
    expect(screen.getByText(t.slugHint)).toBeInTheDocument();
    await user.type(slug, "Claret 2026");
    await submitNew(user);
    expect(await screen.findByText(t.errors.slugInvalid, { selector: "p" })).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
    await user.clear(slug);
    await user.type(slug, "claret-2026");
    await submitNew(user);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body.slug).toBe("claret-2026");
  });

  it("TC-PRF-04 formats the money input and keeps an integer", async () => {
    const { user } = renderWithClient(<ProductForm />);
    const price = screen.getByLabelText(/^Price/);
    expect(price).toHaveAttribute("inputmode", "numeric");
    await user.type(price, "150000");
    expect(price).toHaveValue("150.000");
    await user.type(price, "abc");
    expect(price).toHaveValue("150.000");
    await user.clear(price);
    expect(price).toHaveValue("");
    await submitNew(user);
    expect(await screen.findByText(t.errors.priceRequired, { selector: "p" })).toBeInTheDocument();
  });

  it("TC-PRF-05 enforces the sale rules", async () => {
    api.on("POST", "/api/admin/products", envelope(productDetail), 201);
    const { user } = renderWithClient(<ProductForm />);
    await fillMinimum(user);
    await user.click(screen.getByRole("checkbox", { name: new RegExp(`^${en.products.tags.sale}`) }));
    await submitNew(user);
    expect(await screen.findByText(t.errors.saleNeeded, { selector: "p" })).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^Sale price/), "150000");
    await submitNew(user);
    expect(await screen.findByText(t.errors.saleBelowPrice, { selector: "p" })).toBeInTheDocument();
    expect(writes()).toHaveLength(0);

    await user.clear(screen.getByLabelText(/^Sale price/));
    await user.type(screen.getByLabelText(/^Sale price/), "100000");
    await submitNew(user);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toMatchObject({ sale_price: 100000, tags: ["sale"] });
  });

  it("TC-PRF-06 sends tags in a fixed order", async () => {
    api.on("POST", "/api/admin/products", envelope(productDetail), 201);
    const { user } = renderWithClient(<ProductForm />);
    await fillMinimum(user);
    await user.click(screen.getByRole("checkbox", { name: new RegExp(`^${en.products.tags.new}`) }));
    await user.click(screen.getByRole("checkbox", { name: new RegExp(`^${en.products.tags.featured}`) }));
    await submitNew(user);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body.tags).toEqual(["featured", "new"]);
    expect(screen.getByText(en.productForm.tagHelp.sale)).toBeInTheDocument();
  });

  it("TC-PRF-07 sends null for an empty quota and numbers otherwise", async () => {
    api.on("POST", "/api/admin/products", envelope(productDetail), 201);
    const { user } = renderWithClient(<ProductForm />);
    await fillMinimum(user);
    const quota = screen.getByLabelText(/^Sales quota/);
    await user.type(quota, "2.5");
    await submitNew(user);
    expect(await screen.findByText(t.errors.quotaInvalid, { selector: "p" })).toBeInTheDocument();
    await user.clear(quota);
    await user.type(quota, "200");
    await submitNew(user);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body.sales_quota).toBe(200);
  });

  it("TC-PRF-08 offers only finished items once each and removes lines", async () => {
    const { user } = renderWithClient(<ProductForm />);
    await user.click(screen.getByRole("button", { name: en.components.add }));
    const first = screen.getByLabelText(`${en.components.item} 1`);
    await waitFor(() => expect(within(first).getByRole("option", { name: "Butter Cookies" })).toBeInTheDocument());
    expect(api.calls.find((c) => c.path === "/api/admin/items")?.search).toBe("?kind=finished&active=true&sort=name&limit=100&offset=0");
    await user.selectOptions(first, "Linen Spray 50ml");
    await user.click(screen.getByRole("button", { name: en.components.add }));
    const second = screen.getByLabelText(`${en.components.item} 2`);
    expect(within(second).queryByRole("option", { name: "Linen Spray 50ml" })).not.toBeInTheDocument();
    expect(within(first).queryByRole("option", { name: "Butter Cookies" })).toBeInTheDocument();
    await user.selectOptions(second, "Butter Cookies");
    expect(within(first).queryByRole("option", { name: "Butter Cookies" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.components.remove("Butter Cookies") }));
    expect(screen.queryByLabelText(`${en.components.item} 2`)).not.toBeInTheDocument();
  });

  it("TC-PRF-08 rejects a bad quantity", async () => {
    const { user } = renderWithClient(<ProductForm />);
    await fillMinimum(user);
    await user.clear(screen.getByLabelText(`${en.components.qty} 1`));
    await user.type(screen.getByLabelText(`${en.components.qty} 1`), "0");
    await submitNew(user);
    expect(await screen.findByText(t.errors.componentQty, { selector: "p" })).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it("TC-PRF-09 limits a single product to one line with quantity 1", async () => {
    const { user } = renderWithClient(<ProductForm />);
    await user.click(screen.getByLabelText(en.products.single));
    await user.click(screen.getByRole("button", { name: en.components.add }));
    expect(screen.getByRole("button", { name: en.components.add })).toBeDisabled();
    expect(screen.getByLabelText(`${en.components.qty} 1`)).toHaveAttribute("readonly");
    expect(screen.getByLabelText(`${en.components.qty} 1`)).toHaveValue("1");
    expect(screen.getByText(en.components.singleFixed)).toBeInTheDocument();
  });

  it("TC-PRF-09 will not switch to Single while there are several lines", async () => {
    const { user } = renderWithClient(<ProductForm />);
    await user.click(screen.getByRole("button", { name: en.components.add }));
    await user.click(screen.getByRole("button", { name: en.components.add }));
    await user.click(screen.getByLabelText(en.products.single));
    expect(await screen.findByText(en.components.singleNotice)).toBeInTheDocument();
    expect(screen.getByLabelText(en.products.hamper)).toBeChecked();
  });

  it("TC-PRF-14 allows publishing a product with no image", async () => {
    api.on("POST", "/api/admin/products", envelope({ ...productDetail, media: [] }), 201);
    const { user } = renderWithClient(<ProductForm />);
    await fillMinimum(user);
    await user.click(screen.getByRole("switch", { name: t.isPublished }));
    await submitNew(user);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body.is_published).toBe(true);
    expect("allow_without_image" in writes()[0].body).toBe(false);
  });

  it("TC-PRF-11 shows a taken slug by the slug field and keeps the values", async () => {
    api.on("POST", "/api/admin/products", json(errorBody("conflict", "slug already used"), 409));
    const { user } = renderWithClient(<ProductForm />);
    await fillMinimum(user);
    await user.type(screen.getByLabelText(/^Slug/), "claret-christmas-2026");
    await submitNew(user);
    expect(await screen.findByText(t.slugTaken, { selector: "p" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^Name/)).toHaveValue("CLARET");
    expect(screen.getByRole("button", { name: t.submitCreate })).toBeEnabled();
  });

  it("TC-PRF-16 hides server text on a 500 and keeps the form", async () => {
    api.on("POST", "/api/admin/products", json(errorBody("internal_error", "pq: relation x", [], "r5"), 500));
    const { user } = renderWithClient(<ProductForm />);
    await fillMinimum(user);
    await submitNew(user);
    expect(await screen.findByText(en.common.genericError)).toBeInTheDocument();
    expect(screen.getByText("r5")).toBeInTheDocument();
    expect(screen.queryByText(/pq:/)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Name/)).toHaveValue("CLARET");
  });

  it("TC-PRF-15 sends one request on a fast triple click", async () => {
    let release!: () => void;
    api.on("POST", "/api/admin/products", () => new Promise<Response>((r) => (release = () => r(json(envelope(productDetail), 201)))));
    const { user } = renderWithClient(<ProductForm />);
    await fillMinimum(user);
    const button = screen.getByRole("button", { name: t.submitCreate });
    await user.click(button);
    await user.click(button);
    await user.click(button);
    expect(writes()).toHaveLength(1);
    expect(await screen.findByRole("button", { name: en.common.saving })).toBeDisabled();
    release();
    await waitFor(() => expect(nav.pushed).toHaveLength(1));
  });
});

describe("edit", () => {
  const open = async (over: Record<string, unknown> = {}, url = "/admin/products/prod-1") => {
    api.on("GET", "/api/admin/products/prod-1", envelope({ ...productDetail, ...over }));
    nav.url = url;
    const view = renderWithClient(<EditProductPage id="prod-1" />);
    await screen.findByLabelText(/^Short description/);
    return view;
  };
  const dirty = async (user: User) => {
    await user.clear(screen.getByLabelText(/^Short description/));
    await user.type(screen.getByLabelText(/^Short description/), "New text");
  };

  it("TC-PRF-10 loads, hides the save bar until a change, and sends the full body", async () => {
    api.on("PATCH", "/api/admin/products/prod-1", envelope({ ...productDetail, short_description: "New text" }));
    const { user } = await open();
    expect(screen.queryByRole("button", { name: t.submitSave })).not.toBeInTheDocument();
    expect(screen.getByText(t.typeFixed)).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Name/)).toHaveValue("CLARET");
    expect(screen.getByLabelText(/^Price/)).toHaveValue("150.000");
    await dirty(user);
    await user.click(await screen.findByRole("button", { name: t.submitSave }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ method: "PATCH", path: "/api/admin/products/prod-1" });
    expect(writes()[0].body).toEqual({
      type: "hamper", slug: "claret-christmas-2026", name: "CLARET", short_description: "New text", description: "A box", price: 150000,
      sale_price: 100000, tags: ["featured", "sale"], sales_quota: 200, sort_order: 10,
      components: [{ item_id: "fin-1", qty: 1 }, { item_id: "fin-2", qty: 2 }], is_published: true,
    });
    expect(await screen.findByText(en.products.saved("CLARET"))).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("button", { name: t.submitSave })).not.toBeInTheDocument());
  });

  it("shows the created message after the redirect", async () => {
    await open({}, "/admin/products/prod-1?created=1");
    expect(screen.getByText(en.products.created("CLARET"))).toBeInTheDocument();
  });

  it("TC-PRF-07 shows sold, remaining and a read-only bar", async () => {
    await open();
    expect(screen.getByText("158")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: t.soldCount })).toHaveAttribute("aria-valuenow", "21");
    expect(screen.getByLabelText(/^Sales quota/)).toHaveValue("200");
  });

  it("TC-PRF-07 shows Unlimited when there is no quota", async () => {
    await open({ sales_quota: null, remaining: null, sold_percent: null });
    expect(screen.getByText(t.unlimited)).toBeInTheDocument();
    expect(screen.queryByRole("progressbar", { name: t.soldCount })).not.toBeInTheDocument();
  });

  it("TC-PRF-13 shows cost, margin and warnings, and refreshes them after a save", async () => {
    api.on("PATCH", "/api/admin/products/prod-1", envelope(productDetail));
    const { user } = await open();
    expect(screen.getByText("Rp 61.200")).toBeInTheDocument();
    expect(screen.getByText(/38.8%/)).toBeInTheDocument();
    expect(screen.getByText(/Butter Cookies' has no recipe/)).toBeInTheDocument();
    expect(screen.getByText(t.costNote)).toBeInTheDocument();
    api.on("GET", "/api/admin/products/prod-1", envelope({ ...productDetail, cost: { unit_cost: 70000, margin: 30000, margin_percent: 30, warnings: [] } }));
    await dirty(user);
    await user.click(await screen.findByRole("button", { name: t.submitSave }));
    expect(await screen.findByText("Rp 70.000")).toBeInTheDocument();
  });

  it("TC-PRF-13 shows no cost data for a product without cost", async () => {
    await open({ cost: null });
    expect(screen.getByText(t.noCost)).toBeInTheDocument();
  });

  it("TC-PRF-12 shows the server message when publishing is rejected and keeps the changes", async () => {
    api.on("PATCH", "/api/admin/products/prod-1", json(errorBody("unprocessable", "a product with no components cannot be published"), 422));
    const { user } = await open();
    await dirty(user);
    await user.click(await screen.findByRole("button", { name: t.submitSave }));
    expect(await screen.findByText("a product with no components cannot be published")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Short description/)).toHaveValue("New text");
    expect(screen.getByRole("button", { name: t.submitSave })).toBeEnabled();
  });

  it("TC-PRF-15 warns before leaving while dirty and stops after a save", async () => {
    api.on("PATCH", "/api/admin/products/prod-1", envelope(productDetail));
    const { user } = await open();
    const fire = () => {
      const e = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(fire()).toBe(false);
    await dirty(user);
    expect(fire()).toBe(true);
    await user.click(await screen.findByRole("button", { name: t.submitSave }));
    await waitFor(() => expect(fire()).toBe(false));
  });

  it("discard puts the saved values back", async () => {
    const { user } = await open();
    await dirty(user);
    await user.click(await screen.findByRole("button", { name: t.discard }));
    expect(screen.getByLabelText(/^Short description/)).toHaveValue("Warm gift box");
    expect(screen.queryByRole("button", { name: t.submitSave })).not.toBeInTheDocument();
  });

  it("TC-PRF-14 shows the no-photo hint for a product without media", async () => {
    await open({ media: [] });
    expect(screen.getByText(en.media.noPhoto)).toBeInTheDocument();
  });

  it("shows an error with retry when the product cannot be loaded", async () => {
    api.on("GET", "/api/admin/products/prod-1", json(errorBody("internal_error", "x", [], "r7"), 500));
    renderWithClient(<EditProductPage id="prod-1" />);
    expect(await screen.findByText(en.products.loadError)).toBeInTheDocument();
    expect(screen.getByText("r7")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: en.common.tryAgain })).toBeInTheDocument();
  });
});
