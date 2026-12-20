export type SlotItem = { item_id: string; name: string; stock_qty: number };
export type Slot = { row_no: number; status: "free" | "occupied" | "empty_stock"; items: SlotItem[] };
export type Rack = { id: string; code: string; name: string; row_count: number; is_active: boolean; slots: Slot[] };
export type HistoryRow = { item_id: string; name: string; assigned_at: string; released_at: string | null };

export function needsReleaseConfirm(stockQty: number): boolean {
  return stockQty > 0;
}
