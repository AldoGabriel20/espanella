// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  ItemSchema,
  MovementSchema,
  adjustBody,
  adjustSchema,
  createBody,
  formFromItem,
  itemFormSchema,
  patchBody,
  produceBody,
  produceSchema,
  recipeBody,
  recipeErrors,
} from "@/features/inventory/schemas";
import { ApiFailure, asFailure, getItem, listItems, produceItem } from "@/features/inventory/api";
import { errorBody, finished, finishedDetail, listOf, movement, produceResult, shortDetails, envelope } from "./fixtures/inventory";

const item = ItemSchema.parse(finished);

describe("schemas", () => {
  it("TC-API-01 parses the Go shapes, with optional locations, ref and recipe", () => {
    expect(ItemSchema.parse(finishedDetail).recipe).toHaveLength(1);
    expect(item.recipe).toEqual([]);
    expect(item.locations).toEqual([]);
    expect(ItemSchema.parse({ ...finished, locations: [{ rack_code: "A", row_no: 1 }] }).locations[0].rack_code).toBe("A");
    expect(MovementSchema.parse(movement).created_by.name).toBe("Rina");
    expect(MovementSchema.parse({ ...movement, ref: { type: "batch", id: "b1", label: "Batch 19 Dec" } }).ref?.label).toBe("Batch 19 Dec");
    expect(() => ItemSchema.parse({ ...finished, stock_qty: "42" })).toThrow();
  });
});

describe("adjust rules (AC: note required for adjustment and damaged)", () => {
  const base = { direction: "remove", quantity: "3", reason: "damaged", note: "Broken in transit" } as const;

  it("TC-ADJ-01 builds a signed delta and trims the note", () => {
    const v = adjustSchema.parse({ ...base, note: "  Broken in transit " });
    expect(adjustBody(v)).toEqual({ delta: -3, reason: "damaged", note: "Broken in transit" });
    expect(adjustBody(adjustSchema.parse({ ...base, direction: "add" })).delta).toBe(3);
  });

  it.each(["adjustment", "damaged"] as const)("TC-ADJ-02/03 requires a note for %s", (reason) => {
    for (const note of ["", "   "]) {
      const r = adjustSchema.safeParse({ ...base, reason, note });
      expect(r.success).toBe(false);
      expect(r.error?.issues[0].path).toEqual(["note"]);
    }
  });

  it("TC-ADJ-04 leaves the note optional for return and omits an empty one", () => {
    const v = adjustSchema.parse({ direction: "add", quantity: "2", reason: "return", note: "" });
    expect(adjustBody(v)).toEqual({ delta: 2, reason: "return" });
  });

  it.each(["0", "-2", "1.5", "", "abc", " "])("TC-ADJ-05 rejects quantity %j", (quantity) => {
    expect(adjustSchema.safeParse({ ...base, quantity }).success).toBe(false);
  });

  it("rejects an unknown reason", () => {
    expect(adjustSchema.safeParse({ ...base, reason: "order_pack" }).success).toBe(false);
  });
});

describe("produce rules", () => {
  it("builds the body", () => {
    expect(produceBody(produceSchema.parse({ quantity: "24", note: " Batch 3 " }))).toEqual({ quantity: 24, note: "Batch 3" });
    expect(produceBody(produceSchema.parse({ quantity: "5", note: "" }))).toEqual({ quantity: 5 });
  });

  it.each(["0", "-1", "2.5", ""])("TC-PRD-05 rejects quantity %j", (quantity) => {
    expect(produceSchema.safeParse({ quantity, note: "" }).success).toBe(false);
  });
});

describe("recipe rules", () => {
  it("TC-RCP-01 builds the body", () => {
    expect(recipeBody([{ raw_item_id: "raw-1", qty: "1" }, { raw_item_id: "raw-2", qty: "0.5" }])).toEqual({
      lines: [{ raw_item_id: "raw-1", qty_per_unit: 1 }, { raw_item_id: "raw-2", qty_per_unit: 0.5 }],
    });
    expect(recipeBody([])).toEqual({ lines: [] });
  });

  it("TC-RCP-02 flags a duplicate raw item", () => {
    expect(recipeErrors([{ raw_item_id: "raw-1", qty: "1" }, { raw_item_id: "raw-1", qty: "2" }])).toEqual({
      1: expect.stringMatching(/once/),
    });
  });

  it.each(["0", "-1", "", "abc", "0.00001"])("TC-RCP-03 flags quantity %j", (qty) => {
    expect(Object.keys(recipeErrors([{ raw_item_id: "raw-1", qty }]))).toEqual(["0"]);
  });

  it("flags a line with no raw item and accepts 4 decimals", () => {
    expect(Object.keys(recipeErrors([{ raw_item_id: "", qty: "1" }]))).toEqual(["0"]);
    expect(recipeErrors([{ raw_item_id: "raw-1", qty: "0.0001" }])).toEqual({});
  });
});

describe("item form", () => {
  const valid = { kind: "finished", name: "Linen Spray 50ml", sku: "LS-50", unit: "pcs", low_stock_threshold: "20", initial_stock: "0", description: "", is_active: true };

  it("TC-FRM-01 builds the create body", () => {
    expect(createBody(itemFormSchema.parse(valid))).toEqual({
      kind: "finished", name: "Linen Spray 50ml", sku: "LS-50", unit: "pcs", initial_stock: 0, low_stock_threshold: 20, description: null,
    });
  });

  it("sends null for empty optional fields on create", () => {
    const b = createBody(itemFormSchema.parse({ ...valid, sku: "", low_stock_threshold: "", initial_stock: "" }));
    expect(b).toMatchObject({ sku: null, low_stock_threshold: null, initial_stock: 0 });
  });

  it.each([
    ["empty name", { name: " " }],
    ["name over 200", { name: "x".repeat(201) }],
    ["negative stock", { initial_stock: "-1" }],
    ["negative threshold", { low_stock_threshold: "-5" }],
    ["decimal stock", { initial_stock: "1.5" }],
    ["empty unit", { unit: "" }],
  ])("TC-FRM-02 rejects %s", (_n, patch) => {
    expect(itemFormSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });

  it("TC-FRM-04 patches only changed fields", () => {
    const v = { ...formFromItem(item), name: "Linen Spray 100ml" };
    expect(patchBody(item, v)).toEqual({ patch: { name: "Linen Spray 100ml" }, cleared: [] });
    expect(patchBody(item, formFromItem(item))).toEqual({ patch: {}, cleared: [] });
  });

  it("TC-FRM-05 reports a field that was emptied and does not send it", () => {
    const v = { ...formFromItem(item), sku: "", description: "", low_stock_threshold: "", name: "New name" };
    expect(patchBody(item, v)).toEqual({ patch: { name: "New name" }, cleared: ["sku", "description", "low_stock_threshold"] });
  });

  it("does not report an already empty field as cleared", () => {
    const empty = ItemSchema.parse({ ...finished, sku: null, description: null, low_stock_threshold: null });
    expect(patchBody(empty, formFromItem(empty))).toEqual({ patch: {}, cleared: [] });
  });

  it("TC-FRM-06 patches is_active", () => {
    expect(patchBody(item, { ...formFromItem(item), is_active: false }).patch).toEqual({ is_active: false });
  });

  it("sends a changed threshold as a number, including 0", () => {
    expect(patchBody(item, { ...formFromItem(item), low_stock_threshold: "0" }).patch).toEqual({ low_stock_threshold: 0 });
  });
});

describe("api helper", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  const res = (body: unknown, status = 200) =>
    new Response(body === null ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  it("TC-API-02 maps a 409 body with details and request id", async () => {
    fetchMock.mockResolvedValue(res(errorBody("insufficient_stock", "Not enough stock.", shortDetails, "r1"), 409));
    const err = await produceItem("fin-1", { quantity: 24 }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiFailure);
    expect(err).toMatchObject({ status: 409, code: "insufficient_stock", message: "Not enough stock.", requestId: "r1" });
    expect(err.details).toEqual(shortDetails);
  });

  it("TC-API-02 gives a generic message for 500 and non-JSON bodies", async () => {
    fetchMock.mockResolvedValueOnce(res(errorBody("internal_error", "SELECT secret FROM x"), 500));
    const a = await getItem("x").catch((e) => e);
    expect(a.status).toBe(500);
    expect(a.message).not.toMatch(/SELECT/);
    fetchMock.mockResolvedValueOnce(new Response("<html>bad gateway</html>", { status: 502 }));
    const b = await getItem("x").catch((e) => e);
    expect(b).toMatchObject({ status: 502 });
    expect(b.message).not.toMatch(/html/);
  });

  it("TC-API-02 maps a network error to status 0", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await getItem("x").catch((e) => e)).toMatchObject({ status: 0 });
  });

  it("keeps the server message for 4xx and hides it for 429", async () => {
    fetchMock.mockResolvedValueOnce(res(errorBody("conflict", "sku already used"), 409));
    expect((await getItem("x").catch((e) => e)).message).toBe("sku already used");
    fetchMock.mockResolvedValueOnce(res(errorBody("rate_limited", "internal"), 429));
    expect((await getItem("x").catch((e) => e)).message).toMatch(/Too many/);
  });

  it("TC-LST-01 builds the list URL", async () => {
    fetchMock.mockResolvedValue(res(listOf([finished])));
    const r = await listItems({ kind: "finished", active: true, q: "lin", limit: 20, offset: 40 });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/items?kind=finished&q=lin&active=true&sort=name&limit=20&offset=40");
    expect(r.meta.total).toBe(1);
  });

  it("omits active and q when not set", async () => {
    fetchMock.mockResolvedValue(res(listOf([])));
    await listItems({ kind: "raw" });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/items?kind=raw&sort=name&limit=20&offset=0");
  });

  it("parses a produce result and sends JSON", async () => {
    fetchMock.mockResolvedValue(res(envelope(produceResult)));
    const r = await produceItem("fin-1", { quantity: 24, note: "Batch 3" });
    expect(r.consumed[0].name).toBe("Alcohol");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/admin/items/fin-1/produce");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ quantity: 24, note: "Batch 3" });
  });

  it("asFailure wraps unknown errors", () => {
    expect(asFailure(new Error("zod blew up")).message).toMatch(/Something went wrong/);
    const f = new ApiFailure(409, "x");
    expect(asFailure(f)).toBe(f);
  });
});
