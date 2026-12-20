// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  MAX_LINES,
  addLine,
  cartCount,
  cartSubtotal,
  parseStored,
  removeLine,
  setQuantity,
  type CartLine,
} from "@/features/cart/cart";

const base = (n: number | string, over: Partial<CartLine> = {}) => ({
  product_id: `p-${n}`, slug: `s-${n}`, name: `P ${n}`, unit_price: 100000, image_url: null, max_quantity: 5 as number | null, ...over,
});
const line = (n: number | string, quantity = 1, over: Partial<CartLine> = {}): CartLine => ({ ...base(n, over), quantity });

describe("addLine (TC-CRT-01)", () => {
  it("adds a new product as a new line", () => {
    const r = addLine([], base("A"));
    expect(r.lines).toEqual([line("A", 1)]);
    expect(r.refused).toBe(false);
  });

  it("adds to an existing line up to the limit, then reports the limit", () => {
    let lines: CartLine[] = [];
    for (let i = 0; i < 3; i++) lines = addLine(lines, base("A")).lines;
    expect(lines[0].quantity).toBe(3);
    const r = addLine(lines, base("A"), 10);
    expect(r.lines[0].quantity).toBe(5);
    expect(r.reachedMax).toBe(true);
    expect(addLine(r.lines, base("A")).lines[0].quantity).toBe(5);
  });

  it("limits a new line to max_quantity and 99", () => {
    expect(addLine([], base("A"), 9).lines[0].quantity).toBe(5);
    expect(addLine([], base("B", { max_quantity: null }), 500).lines[0].quantity).toBe(99);
  });

  it("refuses a product that is out of stock (max 0)", () => {
    const r = addLine([], base("A", { max_quantity: 0 }));
    expect(r.refused).toBe(true);
    expect(r.lines).toEqual([]);
  });

  it("refuses the 31st different product", () => {
    let lines: CartLine[] = [];
    for (let i = 0; i < MAX_LINES; i++) lines = addLine(lines, base(i)).lines;
    expect(lines).toHaveLength(30);
    const r = addLine(lines, base("extra"));
    expect(r.refused).toBe(true);
    expect(r.lines).toHaveLength(30);
    // an existing product can still grow
    expect(addLine(lines, base(0)).refused).toBe(false);
  });

  it("refreshes the price and image of an existing line", () => {
    const r = addLine([line("A", 1)], base("A", { unit_price: 90000, image_url: "https://x/y.jpg" }));
    expect(r.lines[0]).toMatchObject({ unit_price: 90000, image_url: "https://x/y.jpg", quantity: 2 });
  });

  it("does not change its input", () => {
    const input = [line("A", 1)];
    addLine(input, base("A"));
    expect(input[0].quantity).toBe(1);
  });
});

describe("setQuantity and removeLine (TC-CRT-01)", () => {
  const lines = [line("A", 2), line("B", 1)];
  it("sets a whole quantity inside the limit", () => {
    expect(setQuantity(lines, "p-A", 4)[0].quantity).toBe(4);
    expect(setQuantity(lines, "p-A", 50)[0].quantity).toBe(5);
    expect(setQuantity(lines, "p-A", 2.9)[0].quantity).toBe(2);
  });
  it("removes the line for zero, a negative number or a fraction below one", () => {
    expect(setQuantity(lines, "p-A", 0)).toHaveLength(1);
    expect(setQuantity(lines, "p-A", -3)).toHaveLength(1);
    expect(setQuantity(lines, "p-A", 0.5)).toHaveLength(1);
    expect(setQuantity(lines, "p-A", NaN)).toHaveLength(1);
  });
  it("removes a line and ignores an unknown id", () => {
    expect(removeLine(lines, "p-B").map((l) => l.product_id)).toEqual(["p-A"]);
    expect(removeLine(lines, "nope")).toHaveLength(2);
    expect(setQuantity(lines, "nope", 3)).toEqual(lines);
  });
});

describe("totals (TC-CRT-03)", () => {
  it("counts and sums whole rupiah", () => {
    const lines = [line("A", 2, { unit_price: 100000 }), line("B", 1, { unit_price: 25000 })];
    expect(cartCount(lines)).toBe(3);
    expect(cartSubtotal(lines)).toBe(225000);
    expect(cartCount([])).toBe(0);
    expect(cartSubtotal([])).toBe(0);
  });
});

describe("parseStored (TC-CRT-02)", () => {
  it("restores a saved cart", () => {
    expect(parseStored(JSON.stringify([line("A", 2)]))).toEqual([line("A", 2)]);
  });
  it.each([
    ["null", null],
    ["empty", ""],
    ["bad json", "{nope"],
    ["not an array", '{"a":1}'],
    ["wrong shape", '[{"product_id":1}]'],
    ["zero quantity", JSON.stringify([line("A", 0)])],
    ["quantity 100", JSON.stringify([line("A", 100)])],
    ["fraction", JSON.stringify([{ ...line("A"), quantity: 1.5 }])],
    ["negative price", JSON.stringify([line("A", 1, { unit_price: -1 })])],
    ["31 lines", JSON.stringify(Array.from({ length: 31 }, (_, i) => line(i)))],
  ])("gives an empty cart for %s", (_n, raw) => {
    expect(parseStored(raw)).toEqual([]);
  });
});
