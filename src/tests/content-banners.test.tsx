import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";

vi.mock("next/navigation", async () => (await import("./fixtures/nav")).navigationMock());

import { BannerList } from "@/features/content/components/BannerList";
import { ContentPage } from "@/features/content/components/ContentPage";
import { en } from "@/content/en";
import { fakeApi, json, withContentDefaults, type FakeApi } from "./fixtures/fake-api";
import { FakeXHR, fakeFile } from "./fixtures/fake-xhr";
import { nav } from "./fixtures/nav";
import { renderWithClient } from "./fixtures/render";
import { envelope, errorBody } from "./fixtures/inventory";
import { banner, presign } from "./fixtures/products";

let api: FakeApi;
const t = en.banners;
const writes = () => api.writes();
const calls = (method: string, re: RegExp) => api.calls.filter((c) => c.method === method && re.test(c.path));
const card = (id: string) => document.querySelector(`[data-banner-id="${id}"]`) as HTMLElement;
const order = () => Array.from(document.querySelectorAll("[data-banner-id]")).map((n) => n.getAttribute("data-banner-id"));
const list = () => screen.getByRole("list", { name: t.listLabel });

async function open() {
  const view = renderWithClient(<BannerList />);
  await screen.findByRole("list", { name: t.listLabel });
  return view;
}

beforeEach(() => {
  api = withContentDefaults(fakeApi());
  api.on("PATCH", /\/banners\/reorder$/, () => new Response(null, { status: 204 }));
  vi.stubGlobal("fetch", api.fetch);
  FakeXHR.install();
  nav.url = "/admin/content";
  nav.pathname = "/admin/content";
});
afterEach(() => {
  vi.unstubAllGlobals();
  nav.listeners.clear();
});

describe("banner list", () => {
  it("TC-BAN-01 lists banners in API order with schedule and active state", async () => {
    await open();
    expect(calls("GET", /\/banners$/)).toHaveLength(1);
    expect(order()).toEqual(["ban-1", "ban-2", "ban-3"]);
    expect(within(card("ban-1")).getByText("20 Dec 2026 to 31 Dec 2026")).toBeInTheDocument();
    expect(within(card("ban-2")).getByText(t.scheduleAlways)).toBeInTheDocument();
    expect(within(card("ban-2")).getByRole("switch", { name: t.active("New in") })).toBeChecked();
    expect(within(card("ban-3")).getByRole("switch", { name: t.active("Sale") })).not.toBeChecked();
    expect(within(card("ban-3")).getByText(t.inactive)).toBeInTheDocument();
    expect(within(card("ban-1")).getByText(t.noImage)).toBeInTheDocument();
    expect(card("ban-2").querySelector("img")).toBeTruthy();
  });

  it("TC-BAN-02 sends the full body when the switch changes", async () => {
    api.on("PATCH", "/api/admin/banners/ban-1", envelope(banner("ban-1")));
    const { user } = await open();
    await user.click(within(card("ban-1")).getByRole("switch", { name: t.active("Christmas") }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toEqual({
      title: "Christmas", subtitle: "Sub", cta_label: "Shop now", cta_url: "/shop", is_active: false,
      starts_at: "2026-12-20T00:00:00+07:00", ends_at: "2026-12-31T23:59:00+07:00",
    });
  });

  it("TC-BAN-02 shows the message when the change is rejected", async () => {
    api.on("PATCH", "/api/admin/banners/ban-1", json(errorBody("unprocessable", "title is required", [], "r4"), 422));
    const { user } = await open();
    await user.click(within(card("ban-1")).getByRole("switch", { name: t.active("Christmas") }));
    expect(await screen.findByText(/Christmas could not be changed\. title is required/)).toBeInTheDocument();
    expect(screen.getByText("r4")).toBeInTheDocument();
    await waitFor(() => expect(within(card("ban-1")).getByRole("switch")).toBeChecked());
  });

  it("TC-BAN-10 shows loading, empty and error states", async () => {
    api.on("GET", "/api/admin/banners", json(envelope([])));
    renderWithClient(<BannerList />);
    expect(screen.getByTestId("banners-loading")).toHaveAttribute("aria-busy", "true");
    expect(await screen.findByText(t.emptyTitle)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: t.create }).length).toBeGreaterThan(0);
  });

  it("TC-BAN-10 shows an error with the request id and retries", async () => {
    let fail = true;
    api.on("GET", "/api/admin/banners", () => (fail ? json(errorBody("internal_error", "x", [], "r9"), 500) : json(envelope([banner("ban-1")]))));
    const { user } = renderWithClient(<BannerList />);
    expect(await screen.findByText(t.errorTitle)).toBeInTheDocument();
    expect(screen.getByText("r9")).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByRole("button", { name: en.common.tryAgain }));
    await screen.findByRole("list", { name: t.listLabel });
  });
});

describe("create and edit", () => {
  it("TC-BAN-03 creates a banner with Jakarta times and says the image comes later", async () => {
    let rows = [banner("ban-1")];
    api.on("GET", "/api/admin/banners", () => json(envelope(rows)));
    api.on("POST", "/api/admin/banners", ({ body }) => {
      rows = [...rows, banner("ban-9", { title: body.title })];
      return json(envelope(rows[1]), 201);
    });
    const { user } = await open();
    await user.click(screen.getAllByRole("button", { name: t.create })[0]);
    const d = within(await screen.findByRole("dialog", { name: t.dialogCreate }));
    expect(d.getByText(t.imageSaveFirst)).toBeInTheDocument();
    await user.type(d.getByLabelText(/^Title/), "Christmas");
    await user.type(d.getByLabelText(/^Button label/), "Shop now");
    await user.type(d.getByLabelText(/^Button link/), "/shop");
    fireEvent.change(d.getByLabelText(/^Starts/), { target: { value: "2026-12-20T00:00" } });
    fireEvent.change(d.getByLabelText(/^Ends/), { target: { value: "2026-12-31T23:59" } });
    await user.click(d.getByRole("button", { name: t.submitCreate }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toEqual({
      title: "Christmas", subtitle: null, cta_label: "Shop now", cta_url: "/shop", is_active: true,
      starts_at: "2026-12-20T00:00:00+07:00", ends_at: "2026-12-31T23:59:00+07:00",
    });
    await waitFor(() => expect(order()).toEqual(["ban-1", "ban-9"]));
    expect(screen.getByRole("status")).toHaveTextContent(t.created("Christmas"));
  });

  it.each(["http://evil.example", "javascript:alert(1)", "//evil.example"])("TC-BAN-04 refuses the link %s", async (url) => {
    const { user } = await open();
    await user.click(screen.getAllByRole("button", { name: t.create })[0]);
    const d = within(await screen.findByRole("dialog"));
    await user.type(d.getByLabelText(/^Title/), "X");
    await user.type(d.getByLabelText(/^Button link/), url);
    await user.click(d.getByRole("button", { name: t.submitCreate }));
    expect(await d.findByText(t.errors.urlInvalid)).toBeInTheDocument();
    expect(d.getByLabelText(/^Button link/)).toHaveAttribute("aria-invalid", "true");
    expect(writes()).toHaveLength(0);
  });

  it("TC-BAN-04 needs a title and an end after the start", async () => {
    const { user } = await open();
    await user.click(screen.getAllByRole("button", { name: t.create })[0]);
    const d = within(await screen.findByRole("dialog"));
    await user.click(d.getByRole("button", { name: t.submitCreate }));
    expect(await d.findByText(t.errors.titleRequired)).toBeInTheDocument();
    await user.type(d.getByLabelText(/^Title/), "X");
    fireEvent.change(d.getByLabelText(/^Starts/), { target: { value: "2026-12-31T00:00" } });
    fireEvent.change(d.getByLabelText(/^Ends/), { target: { value: "2026-12-20T00:00" } });
    await user.click(d.getByRole("button", { name: t.submitCreate }));
    expect(await d.findByText(t.errors.endBeforeStart)).toBeInTheDocument();
    expect(writes()).toHaveLength(0);
  });

  it("edit shows the saved Jakarta times and sends the full body", async () => {
    api.on("PATCH", "/api/admin/banners/ban-1", envelope(banner("ban-1")));
    const { user } = await open();
    await user.click(within(card("ban-1")).getByRole("button", { name: t.editLabel("Christmas") }));
    const d = within(await screen.findByRole("dialog", { name: t.dialogEdit }));
    expect(d.getByLabelText(/^Starts/)).toHaveValue("2026-12-20T00:00");
    expect(d.getByLabelText(/^Ends/)).toHaveValue("2026-12-31T23:59");
    await user.clear(d.getByLabelText(/^Title/));
    await user.type(d.getByLabelText(/^Title/), "Christmas sale");
    await user.click(d.getByRole("button", { name: t.submitSave }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toMatchObject({ title: "Christmas sale", starts_at: "2026-12-20T00:00:00+07:00", ends_at: "2026-12-31T23:59:00+07:00", is_active: true });
  });
});

describe("banner image", () => {
  const openEdit = async () => {
    api.on("POST", /\/image\/presign$/, envelope(presign("ban-1")));
    api.on("POST", /\/image\/complete$/, () => new Response(null, { status: 204 }));
    const view = await open();
    await view.user.click(within(card("ban-1")).getByRole("button", { name: t.editLabel("Christmas") }));
    const d = within(await screen.findByRole("dialog", { name: t.dialogEdit }));
    return { ...view, d };
  };

  it("TC-BAN-07 presigns, PUTs, then completes with no body, and warns about the old image", async () => {
    const { user, d } = await openEdit();
    expect(d.getByText(t.imageGuidance)).toBeInTheDocument();
    expect(d.getByText(t.imageWarning)).toBeInTheDocument();
    const before = calls("GET", /\/banners$/).length;
    await user.upload(d.getByLabelText(t.imageChoose), fakeFile("b.jpg", "image/jpeg", 500_000));
    await waitFor(() => expect(calls("POST", /image\/complete$/)).toHaveLength(1));
    expect(calls("POST", /image\/presign$/)[0].body).toEqual({ filename: "b.jpg", mime_type: "image/jpeg", size_bytes: 500_000 });
    expect(FakeXHR.instances[0]).toMatchObject({ method: "PUT", url: "https://storage.test/upload/u1" });
    expect(calls("POST", /image\/complete$/)[0].body).toBeUndefined();
    expect(await d.findByText(t.imageDone)).toBeInTheDocument();
    await waitFor(() => expect(calls("GET", /\/banners$/).length).toBeGreaterThan(before));
  });

  it("TC-BAN-07 refuses a video on the client", async () => {
    const { d, user } = await (async () => {
      const r = await openEdit();
      return r;
    })();
    const input = d.getByLabelText(t.imageChoose);
    // The input accepts images only, and the client check repeats the rule.
    expect(input).toHaveAttribute("accept", "image/jpeg,image/png,image/webp");
    const { fireEvent: fe } = await import("@testing-library/react");
    fe.change(input, { target: { files: [fakeFile("c.mp4", "video/mp4", 1000)] } });
    expect(await d.findByText(/Use a JPG, PNG or WebP image\./)).toBeInTheDocument();
    expect(calls("POST", /presign$/)).toHaveLength(0);
    void user;
  });

  it("TC-BAN-08 shows the server message when the image is rejected", async () => {
    const { user, d } = await openEdit();
    api.on("POST", /\/image\/complete$/, json(errorBody("unprocessable", "the uploaded file does not match its type or size"), 422));
    await user.upload(d.getByLabelText(t.imageChoose), fakeFile("fake.jpg", "image/jpeg"));
    expect(await d.findByText(/does not match its type or size/)).toBeInTheDocument();
    expect(d.getByLabelText(t.imageChoose)).toBeEnabled();
  });
});

describe("reorder and delete", () => {
  const dt = () => ({ dataTransfer: { setData: vi.fn(), effectAllowed: "", types: [] as string[] } });

  it("TC-BAN-05 moves by buttons", async () => {
    const { user } = await open();
    expect(within(card("ban-1")).getByRole("button", { name: t.moveUp("Christmas", 1, 3) })).toBeDisabled();
    expect(within(card("ban-3")).getByRole("button", { name: t.moveDown("Sale", 3, 3) })).toBeDisabled();
    await user.click(within(card("ban-1")).getByRole("button", { name: t.moveDown("Christmas", 1, 3) }));
    await waitFor(() => expect(calls("PATCH", /reorder$/)).toHaveLength(1));
    expect(calls("PATCH", /reorder$/)[0].body).toEqual({ ids: ["ban-2", "ban-1", "ban-3"] });
    expect(await screen.findByText(t.moved("Christmas", 2, 3))).toBeInTheDocument();
  });

  it("TC-BAN-06 moves by drag and shows the order at once", async () => {
    await open();
    const data = dt();
    fireEvent.dragStart(card("ban-3"), data);
    fireEvent.dragOver(card("ban-1"), data);
    fireEvent.drop(card("ban-1"), data);
    expect(order()).toEqual(["ban-3", "ban-1", "ban-2"]);
    await waitFor(() => expect(calls("PATCH", /reorder$/)).toHaveLength(1));
    expect(calls("PATCH", /reorder$/)[0].body).toEqual({ ids: ["ban-3", "ban-1", "ban-2"] });
  });

  it("TC-BAN-06 brings the old order back when saving fails", async () => {
    api.on("PATCH", /reorder$/, json(errorBody("internal_error", "x", [], "r6"), 500));
    await open();
    const data = dt();
    fireEvent.dragStart(card("ban-3"), data);
    fireEvent.drop(card("ban-1"), data);
    expect(await screen.findByText(t.reorderFailed)).toBeInTheDocument();
    expect(screen.getByText("r6")).toBeInTheDocument();
    expect(order()).toEqual(["ban-1", "ban-2", "ban-3"]);
  });

  it("TC-BAN-09 asks first, then deletes", async () => {
    let rows = ["ban-1", "ban-2", "ban-3"];
    api.on("GET", "/api/admin/banners", () => json(envelope(rows.map((id, i) => banner(id, { title: `T-${id}`, sort_order: i })))));
    api.on("DELETE", "/api/admin/banners/ban-2", () => {
      rows = rows.filter((r) => r !== "ban-2");
      return new Response(null, { status: 204 });
    });
    const { user } = await open();
    await user.click(within(card("ban-2")).getByRole("button", { name: t.deleteLabel("T-ban-2") }));
    let d = within(await screen.findByRole("dialog"));
    await user.click(d.getByRole("button", { name: en.common.cancel }));
    expect(writes()).toHaveLength(0);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(within(card("ban-2")).getByRole("button", { name: t.deleteLabel("T-ban-2") }));
    d = within(await screen.findByRole("dialog"));
    await user.click(d.getByRole("button", { name: en.common.delete }));
    await waitFor(() => expect(order()).toEqual(["ban-1", "ban-3"]));
    expect(writes()[0]).toMatchObject({ method: "DELETE", path: "/api/admin/banners/ban-2" });
    expect(screen.getByRole("status")).toHaveTextContent(t.deleted("T-ban-2"));
  });
});

describe("content page tabs", () => {
  it("TC-CNT-01 defaults to Banners, follows the URL and the arrow keys", async () => {
    const { user } = renderWithClient(<ContentPage />);
    expect(screen.getByRole("tab", { name: en.content.banners })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", "content-tab-banners");
    await screen.findByRole("list", { name: t.listLabel });
    await user.click(screen.getByRole("tab", { name: en.content.store }));
    await waitFor(() => expect(nav.url).toBe("/admin/content?tab=store"));
    expect(screen.getByRole("tab", { name: en.content.store })).toHaveAttribute("aria-selected", "true");
    screen.getByRole("tab", { name: en.content.store }).focus();
    await user.keyboard("{Home}");
    await waitFor(() => expect(nav.url).toBe("/admin/content?tab=banners"));
    await user.keyboard("{End}");
    await waitFor(() => expect(nav.url).toBe("/admin/content?tab=store"));
  });
});

void list;
