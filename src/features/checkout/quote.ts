import type { CartLine } from "@/features/cart/cart";

export type QuoteLine = {
  product_id: string;
  quantity: number;
  name: string;
  unit_price: number;
  line_total: number;
  available: boolean;
  max_quantity: number | null;
};

export type Quote = {
  lines: QuoteLine[];
  items_subtotal: number;
  issues: { product_id: string; code: string; message: string }[];
};

export async function quoteCart(lines: CartLine[]): Promise<Quote> {
  const res = await fetch("/api/public/cart/quote", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lines: lines.map((l) => ({ product_id: l.product_id, quantity: l.quantity })) }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error?.message ?? "Quote failed");
  return body.data as Quote;
}

/** Copy live prices onto stored lines. Names and images stay from the cart. */
export function applyQuote(lines: CartLine[], quote: Quote): CartLine[] {
  const byId = new Map(quote.lines.map((l) => [l.product_id, l]));
  return lines.map((line) => {
    const live = byId.get(line.product_id);
    if (!live) return line;
    return { ...line, unit_price: live.unit_price, max_quantity: live.max_quantity };
  });
}
