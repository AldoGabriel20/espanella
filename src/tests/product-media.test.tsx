import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";

vi.mock("next/navigation", async () => (await import("./fixtures/nav")).navigationMock());

import { EditProductPage } from "@/features/products/components/EditProductPage";
import { en } from "@/content/en";
import { fakeApi, json, withProductDefaults, type FakeApi } from "./fixtures/fake-api";
import { FakeXHR, fakeFile } from "./fixtures/fake-xhr";
import { nav } from "./fixtures/nav";
import { renderWithClient } from "./fixtures/render";
import { envelope, errorBody } from "./fixtures/inventory";
import { media, presign, productDetail } from "./fixtures/products";

let api: FakeApi;
const t = en.media;
const calls = (method: string, suffix: RegExp) => api.calls.filter((c) => c.method === method && suffix.test(c.path));

const noMedia = { ...productDetail, media: [] };
const three = productDetail.media;

async function open(detail: Record<string, unknown> = productDetail, userOptions = {}) {
  api.on("GET", "/api/admin/products/prod-1", envelope(detail));
  nav.url = "/admin/products/prod-1";
  const view = renderWithClient(<EditProductPage id="prod-1" />, userOptions);
  await screen.findByLabelText(/^Short description/);
  return view;
}

const dropzone = () => screen.getByLabelText(t.dropzone) as HTMLInputElement;
const tile = (id: string) => document.querySelector(`[data-media-id="${id}"]`) as HTMLElement;
const order = () => Array.from(document.querySelectorAll("[data-media-id]")).map((n) => n.getAttribute("data-media-id"));

function stubEndpoints(id = "m-9") {
  api.on("POST", /\/media\/presign$/, envelope(presign(id)));
  api.on("POST", /\/media\/complete$/, new Response(null, { status: 204 }));
  api.on("PATCH", /\/media\//, () => new Response(null, { status: 204 }));
  api.on("DELETE", /\/media\//, () => new Response(null, { status: 204 }));
}

beforeEach(() => {
  api = withProductDefaults(fakeApi());
  vi.stubGlobal("fetch", api.fetch);
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 1200, height: 1200, close() {} })));
  FakeXHR.install();
  stubEndpoints();
});
afterEach(() => {
  vi.unstubAllGlobals();
  nav.listeners.clear();
  nav.pushed.length = 0;
});

describe("upload", () => {
  it("TC-MED-01 presigns, PUTs with the returned headers, then completes with the size", async () => {
    FakeXHR.hold = true;
    const { user } = await open(noMedia);
    const file = fakeFile("claret.jpg", "image/jpeg", 1_000_000);
    await user.upload(dropzone(), file);

    await waitFor(() => expect(FakeXHR.instances).toHaveLength(1));
    expect(calls("POST", /presign$/)[0].body).toEqual({ filename: "claret.jpg", mime_type: "image/jpeg", size_bytes: 1_000_000 });
    const x = FakeXHR.instances[0];
    expect(x).toMatchObject({ method: "PUT", url: "https://storage.test/upload/u1", headers: { "Content-Type": "image/jpeg" } });
    const bar = await screen.findByRole("progressbar", { name: t.uploading("claret.jpg") });
    expect(bar).toHaveAttribute("aria-valuenow", "0");
    expect(calls("POST", /complete$/)).toHaveLength(0);

    await act(async () => x.complete());
    await waitFor(() => expect(calls("POST", /complete$/)).toHaveLength(1));
    expect(calls("POST", /complete$/)[0].body).toEqual({ media_id: "m-9", width: 1200, height: 1200 });
    await waitFor(() => expect(screen.queryByRole("progressbar", { name: t.uploading("claret.jpg") })).not.toBeInTheDocument());
  });

  it("TC-MED-02 refuses bad files on the client and sends nothing", async () => {
    const { user } = await open(noMedia, { applyAccept: false });
    await user.upload(dropzone(), [
      fakeFile("a.gif", "image/gif", 100),
      fakeFile("big.jpg", "image/jpeg", 6 * 1024 * 1024),
      fakeFile("big.mp4", "video/mp4", 31 * 1024 * 1024),
      fakeFile("empty.jpg", "image/jpeg", 0),
    ]);
    expect(await screen.findByText(/a\.gif: Use a JPG/)).toBeInTheDocument();
    expect(screen.getByText(/big\.jpg: Images must be 5 MB/)).toBeInTheDocument();
    expect(screen.getByText(/big\.mp4: Videos must be 30 MB/)).toBeInTheDocument();
    expect(screen.getByText(/empty\.jpg: The file is empty/)).toBeInTheDocument();
    expect(calls("POST", /presign$/)).toHaveLength(0);
  });

  it("TC-MED-03 disables the dropzone at 12 media", async () => {
    const twelve = Array.from({ length: 12 }, (_, i) => media(`x-${i}`, { sort_order: i }));
    await open({ ...productDetail, media: twelve });
    expect(dropzone()).toBeDisabled();
    expect(screen.getByText(t.used(12, 12))).toBeInTheDocument();
  });

  it("TC-MED-03 uploads only what fits and reports the rest", async () => {
    const eleven = Array.from({ length: 11 }, (_, i) => media(`x-${i}`, { sort_order: i, is_primary: i === 0 }));
    const { user } = await open({ ...productDetail, media: eleven });
    await user.upload(dropzone(), [fakeFile("a.jpg", "image/jpeg"), fakeFile("b.jpg", "image/jpeg"), fakeFile("c.jpg", "image/jpeg")]);
    expect(await screen.findByText(t.skipped(2))).toBeInTheDocument();
    await waitFor(() => expect(calls("POST", /presign$/)).toHaveLength(1));
  });

  it("TC-MED-04 shows a failed row when the server rejects the file", async () => {
    api.on("POST", /\/media\/complete$/, json(errorBody("unprocessable", "the uploaded file does not match its type or size"), 422));
    const { user } = await open(noMedia);
    api.on("GET", "/api/admin/products/prod-1", envelope({ ...productDetail, media: [media("m-9", { status: "failed", url: "" })] }));
    await user.upload(dropzone(), fakeFile("fake.jpg", "image/jpeg"));
    expect(await screen.findByText(/fake\.jpg: the uploaded file does not match/)).toBeInTheDocument();
    const row = await waitFor(() => {
      const el = tile("m-9");
      expect(el).toBeTruthy();
      return el;
    });
    expect(within(row).getByText(t.status.failed)).toBeInTheDocument();
    expect(within(row).queryByRole("img")).not.toBeInTheDocument();
    expect(within(row).getByRole("button", { name: t.deleteLabel(1) })).toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: new RegExp("primary", "i") })).not.toBeInTheDocument();
  });

  it("TC-MED-05 shows a clear message for each failing step", async () => {
    const { user } = await open(noMedia);
    api.on("POST", /\/media\/presign$/, json(errorBody("unprocessable", "a product has at most 12 media"), 422));
    await user.upload(dropzone(), fakeFile("one.jpg", "image/jpeg"));
    expect(await screen.findByText(/one\.jpg: a product has at most 12 media/)).toBeInTheDocument();

    api.on("POST", /\/media\/presign$/, envelope(presign("m-8")));
    FakeXHR.fail = true;
    await user.upload(dropzone(), fakeFile("two.jpg", "image/jpeg"));
    expect(await screen.findByText(/two\.jpg: The file could not be uploaded/)).toBeInTheDocument();
    expect(calls("POST", /complete$/)).toHaveLength(0);

    FakeXHR.fail = false;
    api.on("POST", /\/media\/complete$/, json(errorBody("internal_error", "pq: x"), 500));
    await user.upload(dropzone(), fakeFile("three.jpg", "image/jpeg"));
    expect(await screen.findByText(/three\.jpg: Something went wrong/)).toBeInTheDocument();
    expect(screen.queryByText(/pq:/)).not.toBeInTheDocument();
  });

  it("TC-MED-06 makes the first ready image primary once", async () => {
    const { user } = await open(noMedia);
    await user.upload(dropzone(), [fakeFile("a.jpg", "image/jpeg"), fakeFile("b.jpg", "image/jpeg")]);
    await waitFor(() => expect(calls("POST", /complete$/)).toHaveLength(2));
    await waitFor(() => expect(calls("PATCH", /\/media\/m-9$/)).toHaveLength(1));
    expect(calls("PATCH", /\/media\/m-9$/)[0].body).toEqual({ is_primary: true });
  });

  it("TC-MED-06 does not touch the primary image when one exists", async () => {
    const { user } = await open();
    await user.upload(dropzone(), fakeFile("a.jpg", "image/jpeg"));
    await waitFor(() => expect(calls("POST", /complete$/)).toHaveLength(1));
    expect(calls("PATCH", /\/media\//)).toHaveLength(0);
  });

  it("TC-MED-12 sends no size for a video and shows a video tile without a star", async () => {
    const { user } = await open({ ...productDetail, media: [media("v-1", { media_type: "video", is_primary: false })] });
    await user.upload(dropzone(), fakeFile("clip.mp4", "video/mp4", 2_000_000));
    await waitFor(() => expect(calls("POST", /complete$/)).toHaveLength(1));
    expect(calls("POST", /complete$/)[0].body).toEqual({ media_id: "m-9" });
    expect(calls("PATCH", /\/media\//)).toHaveLength(0);
    const row = tile("v-1");
    expect(within(row).getAllByText(t.video).length).toBeGreaterThan(0);
    expect(within(row).queryByRole("button", { name: /primary/i })).not.toBeInTheDocument();
  });
});

describe("actions", () => {
  it("TC-MED-07 sets primary, saves and clears alt text, and deletes after a confirm", async () => {
    const { user, client } = await open();
    await user.click(within(tile("m-2")).getByRole("button", { name: t.setPrimary("2") }));
    await waitFor(() => expect(calls("PATCH", /\/media\/m-2$/)).toHaveLength(1));
    expect(calls("PATCH", /\/media\/m-2$/)[0].body).toEqual({ is_primary: true });
    expect(within(tile("m-1")).queryByRole("button", { name: /primary/i })).not.toBeInTheDocument();

    const alt = within(tile("m-2")).getByLabelText(t.alt(2));
    await user.type(alt, "Gift box");
    await user.tab();
    await waitFor(() => expect(calls("PATCH", /\/media\/m-2$/).some((c) => c.body.alt_text === "Gift box")).toBe(true));
    // The server now holds the saved text, as it does after a real save.
    api.on("GET", "/api/admin/products/prod-1", envelope({ ...productDetail, media: [media("m-1"), media("m-2", { alt_text: "Gift box", is_primary: true }), media("m-3")] }));
    await client.invalidateQueries({ queryKey: ["products"] });
    await waitFor(() => expect(within(tile("m-2")).getByLabelText(t.alt(2))).toHaveValue("Gift box"));
    await user.clear(within(tile("m-2")).getByLabelText(t.alt(2)));
    await user.tab();
    await waitFor(() => expect(calls("PATCH", /\/media\/m-2$/).some((c) => c.body.alt_text === "")).toBe(true));

    await user.click(within(tile("m-3")).getByRole("button", { name: t.deleteLabel(3) }));
    let d = within(await screen.findByRole("dialog"));
    await user.click(d.getByRole("button", { name: en.common.cancel }));
    expect(calls("DELETE", /\/media\//)).toHaveLength(0);
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(within(tile("m-3")).getByRole("button", { name: t.deleteLabel(3) }));
    d = within(await screen.findByRole("dialog"));
    await user.click(d.getByRole("button", { name: en.common.delete }));
    await waitFor(() => expect(calls("DELETE", /\/media\/m-3$/)).toHaveLength(1));
  });

  it("does not save alt text that did not change", async () => {
    const { user } = await open();
    await user.click(within(tile("m-2")).getByLabelText(t.alt(2)));
    await user.tab();
    expect(calls("PATCH", /\/media\//)).toHaveLength(0);
  });

  it("TC-MED-11 shows pending and failed rows with text badges and a Delete button", async () => {
    const rows = [media("m-1", { is_primary: true }), media("m-4", { status: "pending", sort_order: 1, url: "" }), media("m-5", { status: "failed", sort_order: 2, url: "" })];
    await open({ ...productDetail, media: rows });
    expect(within(tile("m-4")).getByText(t.status.pending)).toBeInTheDocument();
    expect(within(tile("m-5")).getByText(t.status.failed)).toBeInTheDocument();
    for (const id of ["m-4", "m-5"]) {
      expect(within(tile(id)).getByRole("button", { name: /^Delete media/ })).toBeInTheDocument();
      expect(within(tile(id)).queryByRole("button", { name: /primary/i })).not.toBeInTheDocument();
    }
  });
});

describe("reorder", () => {
  it("TC-MED-08 moves by buttons and sends all ids", async () => {
    const { user } = await open();
    expect(within(tile("m-1")).getByRole("button", { name: t.moveUp(1, 3) })).toBeDisabled();
    expect(within(tile("m-3")).getByRole("button", { name: t.moveDown(3, 3) })).toBeDisabled();
    await user.click(within(tile("m-1")).getByRole("button", { name: t.moveDown(1, 3) }));
    await waitFor(() => expect(calls("PATCH", /reorder$/)).toHaveLength(1));
    expect(calls("PATCH", /reorder$/)[0].body).toEqual({ ids: ["m-2", "m-1", "m-3"] });
    expect(await screen.findByText(t.moved(1, 2, 3))).toBeInTheDocument();
    await user.click(within(tile("m-3")).getByRole("button", { name: t.moveUp(3, 3) }));
    await waitFor(() => expect(calls("PATCH", /reorder$/)).toHaveLength(2));
    expect(calls("PATCH", /reorder$/)[1].body).toEqual({ ids: ["m-2", "m-3", "m-1"] });
  });

  const dt = () => ({ dataTransfer: { setData: vi.fn(), effectAllowed: "", types: [] as string[] } });

  it("TC-MED-09 moves by drag and shows the new order at once", async () => {
    await open();
    const data = dt();
    fireEvent.dragStart(tile("m-3"), data);
    fireEvent.dragOver(tile("m-1"), data);
    fireEvent.drop(tile("m-1"), data);
    expect(order()).toEqual(["m-3", "m-1", "m-2"]);
    await waitFor(() => expect(calls("PATCH", /reorder$/)).toHaveLength(1));
    expect(calls("PATCH", /reorder$/)[0].body).toEqual({ ids: ["m-3", "m-1", "m-2"] });
  });

  it("TC-MED-09 sends nothing for a drop on itself or a drop without a drag", async () => {
    await open();
    const data = dt();
    fireEvent.dragStart(tile("m-2"), data);
    fireEvent.drop(tile("m-2"), data);
    fireEvent.drop(tile("m-1"), data);
    expect(order()).toEqual(["m-1", "m-2", "m-3"]);
    expect(calls("PATCH", /reorder$/)).toHaveLength(0);
  });

  it("TC-MED-10 puts the old order back and shows the request id when saving fails", async () => {
    api.on("PATCH", /reorder$/, json(errorBody("internal_error", "x", [], "r6"), 500));
    const rows = [...three, media("m-4", { status: "pending", sort_order: 3, url: "" })];
    const { user } = await open({ ...productDetail, media: rows });
    await user.click(within(tile("m-1")).getByRole("button", { name: t.moveDown(1, 4) }));
    expect(await screen.findByText(t.reorderFailed)).toBeInTheDocument();
    expect(screen.getByText("r6")).toBeInTheDocument();
    expect(order()).toEqual(["m-1", "m-2", "m-3", "m-4"]);
    expect(calls("PATCH", /reorder$/)[0].body).toEqual({ ids: ["m-2", "m-1", "m-3", "m-4"] });
  });
});

describe("guidance and accessibility", () => {
  it("TC-MED-13 shows the guidance and the no-photo hint", async () => {
    await open(noMedia);
    expect(screen.getByText(t.guidance)).toBeInTheDocument();
    expect(screen.getByText(t.noPhoto)).toBeInTheDocument();
  });

  it("TC-MED-14 gives every control a name and the dropzone a real file input", async () => {
    await open();
    expect(dropzone().type).toBe("file");
    const list = screen.getByRole("list", { name: t.listLabel });
    for (const b of within(list).getAllByRole("button")) expect(b).toHaveAccessibleName();
    for (const i of within(list).getAllByRole("textbox")) expect(i).toHaveAccessibleName();
  });
});
