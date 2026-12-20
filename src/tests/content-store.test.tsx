import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";

vi.mock("next/navigation", async () => (await import("./fixtures/nav")).navigationMock());

import { StoreForm } from "@/features/content/components/StoreForm";
import { en } from "@/content/en";
import { fakeApi, json, withContentDefaults, type FakeApi } from "./fixtures/fake-api";
import { renderWithClient } from "./fixtures/render";
import { envelope, errorBody } from "./fixtures/inventory";
import { store } from "./fixtures/products";

let api: FakeApi;
const t = en.storeProfile;
const writes = () => api.writes();
const field = (name: keyof typeof t.fields) => screen.getByLabelText(new RegExp(`^${t.fields[name]}`));

async function open() {
  const view = renderWithClient(<StoreForm />);
  await screen.findByLabelText(new RegExp(`^${t.fields.store_name}`));
  return view;
}

beforeEach(() => {
  api = withContentDefaults(fakeApi());
  vi.stubGlobal("fetch", api.fetch);
});
afterEach(() => vi.unstubAllGlobals());

describe("store profile", () => {
  it("TC-STO-01 loads all fields in groups, with empty inputs for null values", async () => {
    await open();
    expect(api.calls.filter((c) => c.path === "/api/admin/store" && c.method === "GET")).toHaveLength(1);
    for (const g of Object.values(t.groups)) expect(screen.getByRole("heading", { name: g })).toBeInTheDocument();
    expect(field("store_name")).toHaveValue("Hachi & Lota");
    expect(field("bank_name")).toHaveValue("BCA");
    expect(field("tiktok")).toHaveValue("");
    expect(screen.getByText(t.bankNote)).toBeInTheDocument();
  });

  it("TC-STO-02 keeps Save disabled until a change, then sends all 15 fields", async () => {
    api.on("PUT", "/api/admin/store", envelope({ ...store, tagline: "Hampers made with love" }));
    const { user } = await open();
    expect(screen.getByRole("button", { name: t.save })).toBeDisabled();
    await user.clear(field("tagline"));
    await user.type(field("tagline"), "Hampers made with love");
    await user.click(screen.getByRole("button", { name: t.save }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ method: "PUT", path: "/api/admin/store" });
    expect(Object.keys(writes()[0].body)).toHaveLength(15);
    expect(writes()[0].body).toMatchObject({ tagline: "Hampers made with love", tiktok: null, store_name: "Hachi & Lota" });
    expect(await screen.findByText(t.saved)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: t.save })).toBeDisabled());
  });

  it("TC-STO-03 validates and sends nothing", async () => {
    const { user } = await open();
    await user.clear(field("store_name"));
    await user.clear(field("email"));
    await user.type(field("email"), "not-an-email");
    await user.click(screen.getByRole("button", { name: t.save }));
    expect(await screen.findByText(t.errors.nameRequired)).toBeInTheDocument();
    expect(screen.getByText(t.errors.emailInvalid)).toBeInTheDocument();
    expect(field("store_name")).toHaveAttribute("aria-invalid", "true");
    expect(writes()).toHaveLength(0);
  });

  it("TC-STO-03 limits long text", async () => {
    const { user } = await open();
    await user.clear(field("tagline"));
    await user.click(field("tagline"));
    await user.paste("x".repeat(201));
    await user.click(screen.getByRole("button", { name: t.save }));
    expect(await screen.findByText(t.errors.tooLong(200))).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it("TC-STO-04 sends null for a cleared optional field", async () => {
    api.on("PUT", "/api/admin/store", envelope({ ...store, instagram: null }));
    const { user } = await open();
    await user.clear(field("instagram"));
    await user.click(screen.getByRole("button", { name: t.save }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body.instagram).toBeNull();
  });

  it("TC-STO-05 shows the server message for 422 and a generic one for 500", async () => {
    api.on("PUT", "/api/admin/store", json(errorBody("unprocessable", "store_name is required"), 422));
    const { user } = await open();
    await user.type(field("city"), "X");
    await user.click(screen.getByRole("button", { name: t.save }));
    expect(await screen.findByText("store_name is required")).toBeInTheDocument();
    api.on("PUT", "/api/admin/store", json(errorBody("internal_error", "pq: x", [], "r3"), 500));
    await user.click(screen.getByRole("button", { name: t.save }));
    expect(await screen.findByText(en.common.genericError)).toBeInTheDocument();
    expect(screen.getByText("r3")).toBeInTheDocument();
    expect(screen.queryByText(/pq:/)).not.toBeInTheDocument();
    expect(field("city")).toHaveValue("JakartaX");
  });

  it("TC-STO-06 keeps bank fields out of autofill and the URL", async () => {
    const { user } = await open();
    for (const name of ["bank_name", "bank_account", "account_name"] as const) expect(field(name)).toHaveAttribute("autocomplete", "off");
    await user.clear(field("bank_account"));
    await user.type(field("bank_account"), "9999");
    expect(window.location.href).not.toContain("9999");
    expect(window.localStorage.length).toBe(0);
  });

  it("shows an error with retry when the profile cannot load", async () => {
    api.on("GET", "/api/admin/store", json(errorBody("internal_error", "x", [], "r8"), 500));
    renderWithClient(<StoreForm />);
    expect(await screen.findByText(t.loadError)).toBeInTheDocument();
    expect(screen.getByText("r8")).toBeInTheDocument();
  });
});
