import { z } from "zod";
import { en } from "@/content/en";

// ─── API shapes (file 04 sections 8.1 and 9, checked against the Go structs) ──
// Go `omitempty` drops empty arrays, and `locations` and `ref` are not sent yet,
// so those fields are optional here.

export const RecipeLineSchema = z.object({
  raw_item_id: z.string(),
  name: z.string().optional(),
  qty_per_unit: z.number(),
  unit: z.string().optional(),
});

export const ItemSchema = z.object({
  id: z.string(),
  kind: z.enum(["raw", "finished"]),
  sku: z.string().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  unit: z.string(),
  stock_qty: z.number().int(),
  low_stock_threshold: z.number().int().nullable(),
  is_low: z.boolean(),
  unit_cost: z.number(),
  is_active: z.boolean(),
  recipe_cost_warning: z.boolean(),
  recipe: z.array(RecipeLineSchema).default([]),
  used_in: z
    .array(z.object({ product_id: z.string(), name: z.string(), qty: z.number() }))
    .default([]),
  locations: z.array(z.object({ rack_code: z.string(), row_no: z.number() })).default([]),
});

export const ListMetaSchema = z.object({
  total: z.number(),
  limit: z.number(),
  offset: z.number(),
});

export const MovementSchema = z.object({
  id: z.string(),
  item: z.object({ id: z.string(), name: z.string(), kind: z.string() }),
  delta: z.number().int(),
  qty_after: z.number().int(),
  reason: z.string(),
  ref: z.object({ type: z.string(), id: z.string(), label: z.string() }).nullish(),
  note: z.string().nullable(),
  created_by: z.object({ id: z.string(), name: z.string() }),
  created_at: z.string(),
});

export const ProduceResultSchema = z.object({
  run_id: z.string(),
  finished: z.object({ item_id: z.string(), stock_qty: z.number() }),
  consumed: z.array(
    z.object({ item_id: z.string(), name: z.string(), qty: z.number(), stock_qty: z.number() })
  ),
});

export type Item = z.infer<typeof ItemSchema>;
export type RecipeLine = z.infer<typeof RecipeLineSchema>;
export type Movement = z.infer<typeof MovementSchema>;
export type ProduceResult = z.infer<typeof ProduceResultSchema>;

// ─── Adjust (file 04 section 9) ───────────────────────────────────────────────

const f = en.form.errors;

/** True for text that is a whole number of at least `min`. */
const isWhole = (s: string, min: number) => /^\d+$/.test(s.trim()) && Number(s) >= min;

export const ADJUST_REASONS = ["adjustment", "damaged", "return"] as const;

export const adjustSchema = z
  .object({
    direction: z.enum(["add", "remove"]),
    quantity: z.string().refine((s) => isWhole(s, 1), en.adjust.quantityError),
    reason: z.enum(ADJUST_REASONS),
    note: z.string().max(500),
  })
  .refine((d) => d.reason === "return" || d.note.trim() !== "", {
    message: en.adjust.noteRequired,
    path: ["note"],
  });

export type AdjustValues = z.infer<typeof adjustSchema>;

export function adjustDelta(v: Pick<AdjustValues, "direction" | "quantity">): number {
  const q = Number(v.quantity);
  return v.direction === "add" ? q : -q;
}

export function adjustBody(v: AdjustValues) {
  const note = v.note.trim();
  return { delta: adjustDelta(v), reason: v.reason, ...(note ? { note } : {}) };
}

// ─── Produce ─────────────────────────────────────────────────────────────────

export const produceSchema = z.object({
  quantity: z.string().refine((s) => isWhole(s, 1), en.produce.quantityError),
  note: z.string().max(500),
});

export type ProduceValues = z.infer<typeof produceSchema>;

export function produceBody(v: ProduceValues) {
  const note = v.note.trim();
  return { quantity: Number(v.quantity), ...(note ? { note } : {}) };
}

// ─── Recipe (file 04 section 8.1: max 30 lines, unique raw items) ────────────

export const MAX_RECIPE_LINES = 30;

export type RecipeDraftLine = { raw_item_id: string; qty: string };

const decimalsOk = (n: number) => Math.round(n * 1e4) / 1e4 === n;

/** Returns one error message per bad line index, or an empty object. */
export function recipeErrors(lines: RecipeDraftLine[]): Record<number, string> {
  const errors: Record<number, string> = {};
  const seen = new Set<string>();
  lines.forEach((l, i) => {
    const n = Number(l.qty);
    if (!l.raw_item_id) errors[i] = en.recipe.chooseError;
    else if (seen.has(l.raw_item_id)) errors[i] = en.recipe.duplicateError;
    else if (!l.qty.trim() || !Number.isFinite(n) || n <= 0 || !decimalsOk(n)) errors[i] = en.recipe.qtyError;
    seen.add(l.raw_item_id);
  });
  return errors;
}

export function recipeBody(lines: RecipeDraftLine[]) {
  return { lines: lines.map((l) => ({ raw_item_id: l.raw_item_id, qty_per_unit: Number(l.qty) })) };
}

// ─── Create and edit ─────────────────────────────────────────────────────────

export const itemFormSchema = z.object({
  kind: z.enum(["raw", "finished"]),
  name: z.string().trim().min(1, f.nameRequired).max(200, f.nameTooLong),
  sku: z.string().trim().max(50, f.skuTooLong),
  unit: z.string().trim().min(1, f.unitRequired).max(20, f.unitTooLong),
  low_stock_threshold: z.string().refine((s) => s.trim() === "" || isWhole(s, 0), f.wholeNumber),
  initial_stock: z.string().refine((s) => s.trim() === "" || isWhole(s, 0), f.wholeNumber),
  description: z.string().trim().max(2000, f.descriptionTooLong),
  is_active: z.boolean(),
});

export type ItemFormValues = z.infer<typeof itemFormSchema>;

export const emptyItemForm: ItemFormValues = {
  kind: "finished",
  name: "",
  sku: "",
  unit: "pcs",
  low_stock_threshold: "",
  initial_stock: "",
  description: "",
  is_active: true,
};

export function formFromItem(item: Item): ItemFormValues {
  return {
    kind: item.kind,
    name: item.name,
    sku: item.sku ?? "",
    unit: item.unit,
    low_stock_threshold: item.low_stock_threshold === null ? "" : String(item.low_stock_threshold),
    initial_stock: "",
    description: item.description ?? "",
    is_active: item.is_active,
  };
}

export function createBody(v: ItemFormValues) {
  return {
    kind: v.kind,
    name: v.name,
    sku: v.sku || null,
    unit: v.unit,
    initial_stock: v.initial_stock.trim() === "" ? 0 : Number(v.initial_stock),
    low_stock_threshold: v.low_stock_threshold.trim() === "" ? null : Number(v.low_stock_threshold),
    description: v.description || null,
  };
}

/**
 * Body for PATCH: only changed fields. The API treats a missing field as "no
 * change" (COALESCE), so a field the admin emptied cannot be cleared. Those
 * names are returned in `cleared` so the form can say so.
 */
export function patchBody(original: Item, v: ItemFormValues) {
  const patch: Record<string, string | number | boolean> = {};
  const cleared: ("sku" | "low_stock_threshold" | "description")[] = [];

  if (v.name !== original.name) patch.name = v.name;
  if (v.unit !== original.unit) patch.unit = v.unit;
  if (v.is_active !== original.is_active) patch.is_active = v.is_active;

  if (v.sku === "") {
    if (original.sku !== null) cleared.push("sku");
  } else if (v.sku !== original.sku) patch.sku = v.sku;

  if (v.description === "") {
    if (original.description !== null) cleared.push("description");
  } else if (v.description !== original.description) patch.description = v.description;

  if (v.low_stock_threshold.trim() === "") {
    if (original.low_stock_threshold !== null) cleared.push("low_stock_threshold");
  } else if (Number(v.low_stock_threshold) !== original.low_stock_threshold) {
    patch.low_stock_threshold = Number(v.low_stock_threshold);
  }

  return { patch, cleared };
}
