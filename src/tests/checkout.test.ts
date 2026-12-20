import { afterEach, describe, expect, it, vi } from "vitest";
import { clearClientRef, clientRef } from "@/features/checkout/client-ref";
import { applyQuote } from "@/features/checkout/quote";

describe("checkout", () => {
  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("TC-CHK-04 reuses client_ref until the order is placed", () => {
    const a = clientRef();
    expect(clientRef()).toBe(a);
    clearClientRef();
    expect(clientRef()).not.toBe(a);
  });

  it("TC-CART-01 copies the live unit price", () => {
    const lines = applyQuote(
      [{ product_id: "p", slug: "s", name: "CLARET", image_url: null, unit_price: 150000, quantity: 1, max_quantity: 1 }],
      { lines: [{ product_id: "p", quantity: 1, name: "CLARET", unit_price: 100000, line_total: 100000, available: true, max_quantity: 1 }], items_subtotal: 100000, issues: [] },
    );
    expect(lines[0].unit_price).toBe(100000);
  });
});
