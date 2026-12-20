// JSON copied from the Go struct tags in Leuzien internal/catalog/items.go and internal/inventory/*.go.
// Go omits empty `recipe` and `used_in`, and sends no `locations` or `ref` yet.

export const rawBottle = {
  id: "raw-1", kind: "raw", sku: null, name: "Glass bottle 50ml", description: null, unit: "pcs",
  stock_qty: 100, low_stock_threshold: null, is_low: false, unit_cost: 1500.5, is_active: true, recipe_cost_warning: false,
};
export const rawAlcohol = { ...rawBottle, id: "raw-2", name: "Alcohol", unit: "L", stock_qty: 12, unit_cost: 15000 };

export const finished = {
  id: "fin-1", kind: "finished", sku: "LS-50", name: "Linen Spray 50ml", description: "Room spray", unit: "pcs",
  stock_qty: 42, low_stock_threshold: 20, is_low: false, unit_cost: 0, is_active: true, recipe_cost_warning: false,
};

export const finishedDetail = {
  ...finished,
  unit_cost: 8450,
  recipe: [{ raw_item_id: "raw-1", name: "Glass bottle 50ml", qty_per_unit: 1 }],
  used_in: [{ product_id: "p-1", name: "Gift Box A", qty: 2 }],
};

export const finishedLow = { ...finished, id: "fin-3", name: "Candle", sku: null, stock_qty: 3, is_low: true };
export const finishedNoRecipe = { ...finished, id: "fin-2", name: "Soap", sku: null, recipe_cost_warning: true };

export const movement = {
  id: "m-1",
  item: { id: "fin-1", name: "Linen Spray 50ml", kind: "finished" },
  delta: -12, qty_after: 30, reason: "order_pack", note: null,
  created_by: { id: "u-1", name: "Rina" },
  created_at: "2026-12-19T18:30:00+07:00",
};

export const produceResult = {
  run_id: "run-1",
  finished: { item_id: "fin-1", stock_qty: 66 },
  consumed: [{ item_id: "raw-2", name: "Alcohol", qty: 12, stock_qty: 88 }],
};

export const shortDetails = [
  { field: "raw-2", message: "Alcohol: need 24, have 12" },
  { field: "raw-1", message: "Glass bottle 50ml: need 24, have 10" },
];

export const envelope = (data: unknown, meta?: unknown) => (meta ? { data, meta } : { data });
export const listOf = (rows: unknown[], total = rows.length, offset = 0) =>
  envelope(rows, { total, limit: 20, offset });
export const errorBody = (code: string, message: string, details: unknown[] = [], request_id = "r1") => ({
  error: { code, message, details, request_id },
});
