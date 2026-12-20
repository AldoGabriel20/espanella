import { z } from "zod";

/** One line of the local cart. Prices are the effective price when the line was added. */
export const CartLineSchema = z.object({
  product_id: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().min(1),
  unit_price: z.number().int().nonnegative(),
  image_url: z.string().nullable(),
  quantity: z.number().int().min(1).max(99),
  /** `remaining` from the API. Null means no limit except 99. */
  max_quantity: z.number().int().nullable(),
});

export type CartLine = z.infer<typeof CartLineSchema>;

export const MAX_LINES = 30; // The quote API takes at most 30 lines (file 04 section 4).
export const STORAGE_KEY = "hl_cart_v1";
const HARD_MAX = 99;

const limitOf = (l: Pick<CartLine, "max_quantity">) => Math.min(l.max_quantity ?? HARD_MAX, HARD_MAX);

export type AddResult = { lines: CartLine[]; reachedMax: boolean; refused: boolean };

/** Add a product. A repeat adds to the quantity up to its limit. The 31st different product is refused. */
export function addLine(lines: CartLine[], line: Omit<CartLine, "quantity">, quantity = 1): AddResult {
  const existing = lines.find((l) => l.product_id === line.product_id);
  const max = limitOf(line);
  if (!existing) {
    if (lines.length >= MAX_LINES || max < 1) return { lines, reachedMax: false, refused: true };
    const q = Math.min(Math.max(1, Math.trunc(quantity)), max);
    return { lines: [...lines, { ...line, quantity: q }], reachedMax: q < Math.trunc(quantity) || q === max, refused: false };
  }
  const next = Math.min(existing.quantity + Math.max(1, Math.trunc(quantity)), max);
  return {
    lines: lines.map((l) => (l.product_id === line.product_id ? { ...l, ...line, quantity: next } : l)),
    reachedMax: next === max,
    refused: false,
  };
}

/** Set a quantity. Zero or less removes the line. A fraction is cut. */
export function setQuantity(lines: CartLine[], productId: string, quantity: number): CartLine[] {
  const q = Math.trunc(quantity);
  if (!(q >= 1)) return lines.filter((l) => l.product_id !== productId);
  return lines.map((l) => (l.product_id === productId ? { ...l, quantity: Math.min(q, limitOf(l)) } : l));
}

export const removeLine = (lines: CartLine[], productId: string) => lines.filter((l) => l.product_id !== productId);

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
export const cartSubtotal = (lines: CartLine[]) => lines.reduce((n, l) => n + l.unit_price * l.quantity, 0);

/** Parse stored text. Bad JSON, a wrong shape or too many lines give an empty cart. */
export function parseStored(raw: string | null): CartLine[] {
  if (!raw) return [];
  try {
    const parsed = z.array(CartLineSchema).max(MAX_LINES).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}
