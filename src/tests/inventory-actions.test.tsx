import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("next/navigation", async () => (await import("./fixtures/nav")).navigationMock());

import { ItemsPage } from "@/features/inventory/components/ItemsPage";
import { en } from "@/content/en";
import { fakeApi, json, withDefaults, type FakeApi } from "./fixtures/fake-api";
import { nav } from "./fixtures/nav";
import { envelope, errorBody, finished, finishedDetail, listOf, produceResult, rawAlcohol, rawBottle, shortDetails } from "./fixtures/inventory";

let api: FakeApi;
type User = ReturnType<typeof userEvent.setup>;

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

const trigger = (name: string) => within(screen.getByRole("table")).getByRole("button", { name: en.items.actionsFor(name) });

/** Open a row menu with the keyboard and choose an entry. */
async function rowAction(user: User, name: string, label: string) {
  await screen.findByRole("table");
  trigger(name).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("menuitem", { name: label }));
  return screen.findByRole("dialog");
}

const writes = () => api.writes();
const status = () => screen.getByRole("status");

beforeEach(() => {
  api = withDefaults(fakeApi());
  vi.stubGlobal("fetch", api.fetch);
});

afterEach(() => {
  vi.unstubAllGlobals();
  nav.listeners.clear();
});

// ─── Create and edit ──────────────────────────────────────────────────────────

describe("create and edit", () => {
  it("TC-FRM-01 creates a finished item", async () => {
    api.on("POST", "/api/admin/items", envelope({ ...finished, stock_qty: 0 }, undefined), 201);
    const { user } = renderPage();
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: en.items.create }));
    const d = within(await screen.findByRole("dialog", { name: en.form.createTitle }));
    expect(d.getByLabelText(/^finished$/i)).toBeChecked();
    await user.type(d.getByLabelText(/^Name/), "Linen Spray 50ml");
    await user.type(d.getByLabelText(/^SKU/), "LS-50");
    await user.type(d.getByLabelText(/^Low-stock threshold/), "20");
    await user.type(d.getByLabelText(/^Initial stock/), "0");
    await user.click(d.getByRole("button", { name: en.form.submitCreate }));

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({
      method: "POST",
      path: "/api/admin/items",
      body: { kind: "finished", name: "Linen Spray 50ml", sku: "LS-50", unit: "pcs", initial_stock: 0, low_stock_threshold: 20, description: null },
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(status()).toHaveTextContent(en.items.created("Linen Spray 50ml"));
  });

  it("TC-FRM-02 validates before sending", async () => {
    const { user } = renderPage();
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: en.items.create }));
    const d = within(await screen.findByRole("dialog"));
    await user.clear(d.getByLabelText(/^Unit/));
    await user.click(d.getByRole("button", { name: en.form.submitCreate }));
    const name = d.getByLabelText(/^Name/);
    expect(await d.findByText(en.form.errors.nameRequired)).toBeInTheDocument();
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name.getAttribute("aria-describedby")).toBe("item-name-error");
    expect(d.getByText(en.form.errors.unitRequired)).toBeInTheDocument();

    await user.type(name, "x");
    await user.type(d.getByLabelText(/^Unit/), "pcs");
    await user.type(d.getByLabelText(/^Initial stock/), "-1");
    await user.type(d.getByLabelText(/^Low-stock threshold/), "-5");
    await user.click(d.getByRole("button", { name: en.form.submitCreate }));
    expect(await d.findAllByText(en.form.errors.wholeNumber)).toHaveLength(2);

    await user.clear(d.getByLabelText(/^Initial stock/));
    await user.clear(d.getByLabelText(/^Low-stock threshold/));
    await user.clear(name);
    fireEvent.change(name, { target: { value: "x".repeat(201) } });
    await user.click(d.getByRole("button", { name: en.form.submitCreate }));
    expect(await d.findByText(en.form.errors.nameTooLong)).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it("TC-FRM-03 keeps the dialog open on a duplicate SKU", async () => {
    api.on("POST", "/api/admin/items", json(errorBody("conflict", "sku already used"), 409));
    const { user } = renderPage();
    await screen.findByRole("table");
    await user.click(screen.getByRole("button", { name: en.items.create }));
    const d = within(await screen.findByRole("dialog"));
    await user.type(d.getByLabelText(/^Name/), "Linen Spray");
    await user.type(d.getByLabelText(/^SKU/), "LS-50");
    await user.click(d.getByRole("button", { name: en.form.submitCreate }));
    expect(await d.findByText("sku already used")).toBeInTheDocument();
    expect(d.getByLabelText(/^SKU/)).toHaveValue("LS-50");
    expect(d.getByRole("button", { name: en.form.submitCreate })).toBeEnabled();
  });

  it("TC-FRM-04 sends only the changed field and fixes the kind", async () => {
    api.on("PATCH", "/api/admin/items/fin-1", envelope({ ...finished, name: "Linen Spray 100ml" }));
    const { user } = renderPage();
    const dialog = await rowAction(user, "Linen Spray 50ml", en.items.menu.edit);
    const d = within(dialog);
    expect(d.queryByLabelText(/^Initial stock/)).not.toBeInTheDocument();
    expect(d.queryByRole("radio")).not.toBeInTheDocument();
    expect(d.getByText(en.form.kindFixed)).toBeInTheDocument();
    await user.clear(d.getByLabelText(/^Name/));
    await user.type(d.getByLabelText(/^Name/), "Linen Spray 100ml");
    await user.click(d.getByRole("button", { name: en.form.submitEdit }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ method: "PATCH", path: "/api/admin/items/fin-1", body: { name: "Linen Spray 100ml" } });
    expect(Object.keys(writes()[0].body)).toEqual(["name"]);
  });

  it("TC-FRM-05 says a cleared field cannot be saved and sends nothing", async () => {
    const { user } = renderPage();
    const d = within(await rowAction(user, "Linen Spray 50ml", en.items.menu.edit));
    await user.clear(d.getByLabelText(/^SKU/));
    await user.click(d.getByRole("button", { name: en.form.submitEdit }));
    expect(await d.findByText(en.form.cannotClear)).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("TC-FRM-06 switches Active off", async () => {
    api.on("PATCH", "/api/admin/items/fin-1", envelope(finished));
    const { user } = renderPage();
    const d = within(await rowAction(user, "Linen Spray 50ml", en.items.menu.edit));
    expect(d.getByLabelText(en.form.isActive)).toBeChecked();
    await user.click(d.getByLabelText(en.form.isActive));
    await user.click(d.getByRole("button", { name: en.form.submitEdit }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toEqual({ is_active: false });
  });

  it("TC-FRM-06 switches an inactive item back on", async () => {
    api.on("GET", "/api/admin/items", json(listOf([{ ...finished, is_active: false }])));
    api.on("PATCH", "/api/admin/items/fin-1", envelope(finished));
    const { user } = renderPage("/admin/items?active=all");
    const d = within(await rowAction(user, "Linen Spray 50ml", en.items.menu.edit));
    expect(d.getByLabelText(en.form.isActive)).not.toBeChecked();
    await user.click(d.getByLabelText(en.form.isActive));
    await user.click(d.getByRole("button", { name: en.form.submitEdit }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toEqual({ is_active: true });
  });
});

// ─── Adjust ───────────────────────────────────────────────────────────────────

describe("adjust", () => {
  const open = (user: User) => rowAction(user, "Linen Spray 50ml", en.items.menu.adjust).then((d) => within(d));
  const save = (d: ReturnType<typeof within>) => d.getByRole("button", { name: en.adjust.submit });

  it("TC-ADJ-01 removes stock with a note and previews the new stock", async () => {
    api.on("POST", "/api/admin/items/fin-1/adjust", envelope({ id: "m1", item_id: "fin-1", delta: -3, qty_after: 39, reason: "damaged" }));
    const { user } = renderPage();
    const d = await open(user);
    await user.type(d.getByLabelText(/^Quantity/), "3");
    await user.selectOptions(d.getByLabelText(/^Reason/), "damaged");
    await user.type(d.getByLabelText(/^Note/), "Broken in transit");
    expect(d.getByText(en.adjust.newStock(39, "pcs"))).toBeInTheDocument();
    await user.click(save(d));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ path: "/api/admin/items/fin-1/adjust", body: { delta: -3, reason: "damaged", note: "Broken in transit" } });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(status()).toHaveTextContent("Stock of Linen Spray 50ml changed by -3.");
  });

  it.each([
    ["TC-ADJ-02", "adjustment", ""],
    ["TC-ADJ-02", "adjustment", "   "],
    ["TC-ADJ-03", "damaged", ""],
  ])("%s requires a note for %s (note %j)", async (_id, reason, note) => {
    const { user } = renderPage();
    const d = await open(user);
    await user.type(d.getByLabelText(/^Quantity/), "5");
    await user.selectOptions(d.getByLabelText(/^Reason/), reason);
    if (note) await user.type(d.getByLabelText(/^Note/), note);
    expect(d.getByLabelText(/^Note/).closest("div")?.querySelector("label")).toHaveTextContent(en.common.required);
    await user.click(save(d));
    expect(await d.findByText(en.adjust.noteRequired, { selector: "#adjust-note-error" })).toBeInTheDocument();
    expect(d.getByLabelText(/^Note/)).toHaveAttribute("aria-invalid", "true");
    expect(writes()).toHaveLength(0);
  });

  it("TC-ADJ-04 sends a return with no note and calls the note optional", async () => {
    api.on("POST", "/api/admin/items/fin-1/adjust", envelope({ id: "m1" }));
    const { user } = renderPage();
    const d = await open(user);
    await user.click(d.getByLabelText(en.adjust.add));
    await user.type(d.getByLabelText(/^Quantity/), "2");
    await user.selectOptions(d.getByLabelText(/^Reason/), "return");
    expect(d.getByText(en.common.optional)).toBeInTheDocument();
    await user.click(save(d));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toEqual({ delta: 2, reason: "return" });
  });

  it.each(["0", "-2", "1.5", ""])("TC-ADJ-05 rejects quantity %j", async (q) => {
    const { user } = renderPage();
    const d = await open(user);
    await user.selectOptions(d.getByLabelText(/^Reason/), "return");
    if (q) await user.type(d.getByLabelText(/^Quantity/), q);
    await user.click(save(d));
    expect(await d.findByText(en.adjust.quantityError)).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it("TC-ADJ-06 blocks a result below zero", async () => {
    const { user } = renderPage();
    const d = await open(user);
    await user.type(d.getByLabelText(/^Quantity/), "50");
    expect(d.getByRole("status")).toHaveTextContent("New stock: -8 pcs");
    expect(d.getByRole("status")).toHaveTextContent(en.adjust.negative);
    expect(save(d)).toBeDisabled();
  });

  it("TC-ADJ-06 shows the short item from a 409 and refetches (stale screen)", async () => {
    api.on(
      "POST",
      "/api/admin/items/fin-1/adjust",
      json(errorBody("insufficient_stock", "Not enough stock.", [{ field: "fin-1", message: "Linen Spray 50ml: need 40, have 30" }]), 409)
    );
    const { user } = renderPage();
    const d = await open(user);
    await user.type(d.getByLabelText(/^Quantity/), "40");
    await user.type(d.getByLabelText(/^Note/), "count");
    const listBefore = api.calls.filter((c) => c.method === "GET" && c.path === "/api/admin/items").length;
    await user.click(save(d));
    expect(await d.findByText("Linen Spray 50ml: need 40, have 30")).toBeInTheDocument();
    await waitFor(() => expect(api.calls.filter((c) => c.method === "GET" && c.path === "/api/admin/items").length).toBeGreaterThan(listBefore));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("TC-ADJ-07 sends one request on a fast triple click", async () => {
    let release!: () => void;
    api.on("POST", "/api/admin/items/fin-1/adjust", () => new Promise<Response>((r) => (release = () => r(json(envelope({ id: "m1" }))))));
    const { user } = renderPage();
    const d = await open(user);
    await user.type(d.getByLabelText(/^Quantity/), "1");
    await user.type(d.getByLabelText(/^Note/), "count");
    const button = save(d);
    await user.click(button);
    await user.click(button);
    await user.click(button);
    expect(writes()).toHaveLength(1);
    expect(await d.findByRole("button", { name: en.common.saving })).toBeDisabled();
    release();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("TC-ADJ-08 keeps the form on a server error without leaking text", async () => {
    api.on("POST", "/api/admin/items/fin-1/adjust", json(errorBody("internal_error", "pq: relation x", [], "r5"), 500));
    const { user } = renderPage();
    const d = await open(user);
    await user.type(d.getByLabelText(/^Quantity/), "1");
    await user.type(d.getByLabelText(/^Note/), "count");
    await user.click(save(d));
    expect(await d.findByText(en.common.genericError)).toBeInTheDocument();
    expect(d.getByText("r5")).toBeInTheDocument();
    expect(d.queryByText(/pq:/)).not.toBeInTheDocument();
    expect(d.getByLabelText(/^Note/)).toHaveValue("count");
  });
});

// ─── Produce ──────────────────────────────────────────────────────────────────

describe("produce", () => {
  const open = (user: User) => rowAction(user, "Linen Spray 50ml", en.items.menu.produce).then((d) => within(d));
  const run = async (user: User, d: ReturnType<typeof within>, qty = "24") => {
    await user.type(d.getByLabelText(/^Quantity to make/), qty);
    await user.click(d.getByRole("button", { name: en.produce.submit }));
  };

  it("TC-PRD-01 produces and shows the raw items used", async () => {
    api.on("POST", "/api/admin/items/fin-1/produce", envelope(produceResult));
    const { user } = renderPage();
    const d = await open(user);
    await user.type(d.getByLabelText(/^Note/), "Batch 3");
    await run(user, d);
    expect(await d.findByText(en.produce.doneTitle)).toBeInTheDocument();
    expect(writes()[0]).toMatchObject({ path: "/api/admin/items/fin-1/produce", body: { quantity: 24, note: "Batch 3" } });
    expect(d.getByText("Alcohol: 12")).toBeInTheDocument();
    await user.click(d.getByRole("button", { name: en.produce.done }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(status()).toHaveTextContent("Made 24 Linen Spray 50ml. Stock is now 66.");
  });

  it("TC-PRD-02 lists every short raw item and changes nothing", async () => {
    api.on("POST", "/api/admin/items/fin-1/produce", json(errorBody("insufficient_stock", "Not enough stock.", shortDetails), 409));
    const { user } = renderPage();
    const d = await open(user);
    await run(user, d);
    expect(await d.findByText(en.produce.shortTitle)).toBeInTheDocument();
    const items = d.getAllByRole("listitem").map((li) => li.textContent);
    expect(items).toEqual(["Alcohol: need 24, have 12", "Glass bottle 50ml: need 24, have 10"]);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(d.queryByText(en.produce.doneTitle)).not.toBeInTheDocument();
  });

  it("TC-PRD-03 uses singular wording for one short item", async () => {
    api.on("POST", "/api/admin/items/fin-1/produce", json(errorBody("insufficient_stock", "x", [shortDetails[0]]), 409));
    const { user } = renderPage();
    const d = await open(user);
    await run(user, d);
    expect(await d.findByText(en.produce.shortOne)).toBeInTheDocument();
    expect(d.getAllByRole("listitem")).toHaveLength(1);
  });

  it("TC-PRD-04 explains a missing recipe and links to the drawer", async () => {
    api.on("POST", "/api/admin/items/fin-1/produce", json(errorBody("unprocessable", "item has no recipe"), 422));
    const { user } = renderPage();
    const d = await open(user);
    await run(user, d);
    expect(await d.findByText(en.produce.noRecipe)).toBeInTheDocument();
    await user.click(d.getByRole("button", { name: en.produce.openRecipe }));
    await waitFor(() => expect(nav.url).toBe("/admin/items?item=fin-1"));
  });

  it.each(["0", "-1", "2.5", ""])("TC-PRD-05 rejects quantity %j", async (q) => {
    const { user } = renderPage();
    const d = await open(user);
    if (q) await user.type(d.getByLabelText(/^Quantity to make/), q);
    await user.click(d.getByRole("button", { name: en.produce.submit }));
    expect(await d.findByText(en.produce.quantityError)).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it("TC-PRD-06 does not offer Produce for a raw item in the row menu or the drawer", async () => {
    api.on("GET", "/api/admin/items/raw-1", envelope(rawBottle));
    renderPage("/admin/items?item=raw-1");
    const drawer = within(await screen.findByRole("dialog"));
    await drawer.findByText(en.drawer.locations);
    expect(drawer.queryByRole("button", { name: en.items.menu.produce })).not.toBeInTheDocument();
    expect(drawer.getByRole("button", { name: en.items.menu.adjust })).toBeInTheDocument();
  });
});

// ─── Recipe ───────────────────────────────────────────────────────────────────

describe("recipe editor", () => {
  const openEditor = async (user: User, detail: unknown = finishedDetail) => {
    api.on("GET", "/api/admin/items/fin-1", envelope(detail));
    const view = renderPage("/admin/items?item=fin-1");
    const d = within(await screen.findByRole("dialog"));
    await user.click(await d.findByRole("button", { name: en.recipe.edit }));
    return { d, ...view };
  };

  it("TC-RCP-01 replaces the recipe", async () => {
    api.on("PUT", "/api/admin/items/fin-1/recipe", envelope({ ...finishedDetail, unit_cost: 16000 }));
    const user = userEvent.setup();
    const { d } = await openEditor(user);
    await user.click(d.getByRole("button", { name: en.recipe.addLine }));
    const second = d.getByLabelText(`${en.recipe.rawItem} 2`);
    await waitFor(() => expect(within(second).getByRole("option", { name: "Alcohol" })).toBeInTheDocument());
    await user.selectOptions(second, "Alcohol");
    await user.type(d.getByLabelText(`${en.recipe.qtyPerUnit} 2`), "0.5");
    await user.click(d.getByRole("button", { name: en.recipe.save }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({
      method: "PUT",
      path: "/api/admin/items/fin-1/recipe",
      body: { lines: [{ raw_item_id: "raw-1", qty_per_unit: 1 }, { raw_item_id: "raw-2", qty_per_unit: 0.5 }] },
    });
    await waitFor(() => expect(d.queryByRole("button", { name: en.recipe.save })).not.toBeInTheDocument());
  });

  it("TC-RCP-02 offers each raw item to one line only", async () => {
    const user = userEvent.setup();
    const { d } = await openEditor(user);
    await user.click(d.getByRole("button", { name: en.recipe.addLine }));
    const first = d.getByLabelText(`${en.recipe.rawItem} 1`);
    const second = d.getByLabelText(`${en.recipe.rawItem} 2`);
    await waitFor(() => expect(within(second).getByRole("option", { name: "Alcohol" })).toBeInTheDocument());
    expect(within(second).queryByRole("option", { name: "Glass bottle 50ml" })).not.toBeInTheDocument();
    await user.selectOptions(second, "Alcohol");
    expect(within(first).queryByRole("option", { name: "Alcohol" })).not.toBeInTheDocument();
    expect(within(first).getByRole("option", { name: "Glass bottle 50ml" })).toBeInTheDocument();
  });

  it("TC-RCP-03 stops at 30 lines", async () => {
    api.on("GET", "/api/admin/items", ({ url }) =>
      url.searchParams.get("kind") === "raw"
        ? json(listOf(Array.from({ length: 31 }, (_, i) => ({ ...rawBottle, id: `r-${i}`, name: `Raw ${i}` }))))
        : json(listOf([finished]))
    );
    const user = userEvent.setup();
    const { d } = await openEditor(user, { ...finishedDetail, recipe: [] });
    const add = d.getByRole("button", { name: en.recipe.addLine });
    await waitFor(() => expect(add).toBeEnabled());
    for (let i = 0; i < 30; i++) fireEvent.click(add);
    expect(d.getAllByLabelText(new RegExp(`^${en.recipe.rawItem} \\d+$`))).toHaveLength(30);
    expect(add).toBeDisabled();
    expect(d.getByText(en.recipe.max)).toBeInTheDocument();
  });

  it.each(["0", "-1", ""])("TC-RCP-03 rejects quantity %j on a line", async (qty) => {
    const user = userEvent.setup();
    const { d } = await openEditor(user);
    const input = d.getByLabelText(`${en.recipe.qtyPerUnit} 1`);
    await user.clear(input);
    if (qty) await user.type(input, qty);
    await user.click(d.getByRole("button", { name: en.recipe.save }));
    expect(await d.findByText(en.recipe.qtyError)).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it("TC-RCP-04 asks before saving an empty recipe", async () => {
    api.on("PUT", "/api/admin/items/fin-1/recipe", envelope({ ...finishedDetail, recipe: [], recipe_cost_warning: true }));
    const user = userEvent.setup();
    const { d } = await openEditor(user);
    await user.click(d.getByRole("button", { name: en.recipe.removeLine("Glass bottle 50ml") }));
    await user.click(d.getByRole("button", { name: en.recipe.save }));
    expect(await d.findByText(en.recipe.emptyConfirm)).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
    await user.click(d.getByRole("button", { name: en.recipe.confirmEmpty }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toEqual({ lines: [] });
  });

  it("TC-RCP-05 keeps the editor open when a line is rejected", async () => {
    api.on("PUT", "/api/admin/items/fin-1/recipe", json(errorBody("unprocessable", "recipe line rejected"), 422));
    const user = userEvent.setup();
    const { d } = await openEditor(user);
    await user.click(d.getByRole("button", { name: en.recipe.save }));
    expect(await d.findByText("recipe line rejected")).toBeInTheDocument();
    expect(d.getByRole("button", { name: en.recipe.save })).toBeInTheDocument();
    expect(d.getByLabelText(`${en.recipe.rawItem} 1`)).toHaveValue("raw-1");
  });
});

// ─── Delete ───────────────────────────────────────────────────────────────────

describe("delete", () => {
  it("TC-DEL-01 asks first, then deletes and removes the row", async () => {
    let rows = [finished, { ...finished, id: "fin-9", name: "Spare", sku: null }];
    api.on("GET", "/api/admin/items", () => json(listOf(rows)));
    api.on("DELETE", "/api/admin/items/fin-9", () => {
      rows = rows.filter((r) => r.id !== "fin-9");
      return new Response(null, { status: 204 });
    });
    const { user } = renderPage();
    let d = within(await rowAction(user, "Spare", en.items.menu.delete));
    await user.click(d.getByRole("button", { name: en.common.cancel }));
    expect(writes()).toHaveLength(0);

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    d = within(await rowAction(user, "Spare", en.items.menu.delete));
    expect(screen.getByRole("dialog", { name: en.delete.title("Spare") })).toBeInTheDocument();
    await user.click(d.getByRole("button", { name: en.delete.confirm }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ method: "DELETE", path: "/api/admin/items/fin-9" });
    await waitFor(() => expect(within(screen.getByRole("table")).queryByText("Spare")).not.toBeInTheDocument());
    expect(status()).toHaveTextContent(en.items.deleted("Spare"));
  });

  it("TC-DEL-02 offers Deactivate when the item has history", async () => {
    api.on("DELETE", "/api/admin/items/fin-1", json(errorBody("conflict", "item has history. Deactivate it instead"), 409));
    api.on("PATCH", "/api/admin/items/fin-1", envelope({ ...finished, is_active: false }));
    const { user } = renderPage();
    const d = within(await rowAction(user, "Linen Spray 50ml", en.items.menu.delete));
    await user.click(d.getByRole("button", { name: en.delete.confirm }));
    expect(await d.findByText("item has history. Deactivate it instead")).toBeInTheDocument();
    await user.click(d.getByRole("button", { name: en.delete.deactivate }));
    await waitFor(() => expect(writes().some((w) => w.method === "PATCH" && w.body.is_active === false)).toBe(true));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(status()).toHaveTextContent(en.items.deactivated("Linen Spray 50ml"));
  });

  it("TC-DEL-03 returns focus to the row menu button after Escape", async () => {
    const { user } = renderPage();
    await rowAction(user, "Linen Spray 50ml", en.items.menu.delete);
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger("Linen Spray 50ml")).toHaveFocus());
  });

  it("closes the drawer after deleting its item", async () => {
    api.on("DELETE", "/api/admin/items/fin-1", new Response(null, { status: 204 }));
    const { user } = renderPage("/admin/items?item=fin-1");
    const drawer = within(await screen.findByRole("dialog"));
    await user.click(await drawer.findByRole("button", { name: en.items.menu.delete }));
    const confirm = within(await screen.findByRole("dialog", { name: en.delete.title("Linen Spray 50ml") }));
    await user.click(confirm.getByRole("button", { name: en.delete.confirm }));
    await waitFor(() => expect(nav.url).toBe("/admin/items"));
  });
});

void rawAlcohol;
