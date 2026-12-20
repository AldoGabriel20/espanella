"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";

type PoolOrder = { id: string; order_no: string; customer_name: string; ship_by: string; ship_by_tag: string; suggested: boolean };
type PickItem = { item_id: string; name: string; required_qty: number; picked_qty: number; stock_qty: number; shortage: number; locations: { rack_code: string; row_no: number }[] };
type Batch = { id: string; name: string; status: string; pick_list: PickItem[] };

export default function FulfillmentPage() {
  const [orders, setOrders] = React.useState<PoolOrder[]>([]);
  const [selected, setSelected] = React.useState<string[]>([]);
  const [pick, setPick] = React.useState<PickItem[]>([]);
  const [batch, setBatch] = React.useState<Batch | null>(null);
  const [tab, setTab] = React.useState<"orders" | "pick">("orders");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    fetch("/api/admin/fulfillment/pool")
      .then((r) => r.json())
      .then((body) => setOrders(body.data?.orders ?? []))
      .catch(() => setError("Could not load the pool."));
  }, []);

  React.useEffect(() => {
    if (selected.length === 0) {
      setPick([]);
      return;
    }
    const t = setTimeout(() => {
      fetch("/api/admin/fulfillment/batches/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_ids: selected }),
      })
        .then((r) => r.json())
        .then((body) => setPick(body.data?.pick_list ?? []));
    }, 200);
    return () => clearTimeout(t);
  }, [selected]);

  async function createBatch() {
    const res = await fetch("/api/admin/fulfillment/batches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order_ids: selected }),
    });
    const body = await res.json();
    if (!res.ok) {
      setError(body?.error?.message ?? "Create failed.");
      return;
    }
    setBatch(body.data);
  }

  async function tick(item: PickItem) {
    if (!batch) return;
    const next = item.picked_qty >= item.required_qty ? 0 : item.required_qty;
    const res = await fetch(`/api/admin/fulfillment/batches/${batch.id}/picked`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: [{ item_id: item.item_id, picked_qty: next }] }),
    });
    const body = await res.json();
    if (res.ok) setBatch(body.data);
  }

  async function complete() {
    if (!batch) return;
    const res = await fetch(`/api/admin/fulfillment/batches/${batch.id}/complete`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const body = await res.json().catch(() => null);
    if (!res.ok) setError(body?.error?.message ?? "Complete failed.");
    else setBatch(body.data);
  }

  async function cancel() {
    if (!batch) return;
    const res = await fetch(`/api/admin/fulfillment/batches/${batch.id}/cancel`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    if (res.ok) setBatch(null);
  }

  const list = batch?.pick_list ?? pick;

  return (
    <div className="space-y-4">
      <style>{`@media print { @page { size: A4; margin: 12mm; } body * { visibility: hidden; } #print-root, #print-root * { visibility: visible; } #print-root { position: absolute; left: 0; top: 0; width: 100%; } }`}</style>
      <h1 className="font-display text-3xl print:hidden">Fulfillment</h1>
      {error && <p role="alert">{error}</p>}
      <div className="flex gap-2 md:hidden print:hidden">
        <Button type="button" variant={tab === "orders" ? "default" : "outline"} onClick={() => setTab("orders")}>
          Orders
        </Button>
        <Button type="button" variant={tab === "pick" ? "default" : "outline"} onClick={() => setTab("pick")}>
          Pick list
        </Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 print:hidden">
        <section className={tab === "orders" ? "" : "hidden md:block"}>
          <h2 className="font-display text-xl">Ready to pack</h2>
          <ul className="divide-y">
            {orders.map((o) => (
              <li key={o.id} className="flex items-center gap-2 py-2">
                <input
                  type="checkbox"
                  className="h-11 w-11"
                  checked={selected.includes(o.id)}
                  onChange={(e) => setSelected((cur) => (e.target.checked ? [...cur, o.id] : cur.filter((id) => id !== o.id)))}
                  aria-label={o.order_no}
                />
                <span>
                  {o.order_no} · {o.customer_name} · {o.ship_by} · {o.ship_by_tag}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className={tab === "pick" ? "" : "hidden md:block"}>
          <h2 className="font-display text-xl">Pick list</h2>
          <PickRows items={list} onTick={batch ? tick : undefined} />
          {!batch && (
            <Button type="button" className="mt-3" disabled={selected.length === 0} onClick={createBatch}>
              Create batch and lock
            </Button>
          )}
          {batch && batch.status === "in_progress" && (
            <div className="mt-3 flex gap-2">
              <Button type="button" onClick={complete}>
                Complete batch
              </Button>
              <Button type="button" variant="outline" onClick={cancel}>
                Cancel batch
              </Button>
              <Button type="button" variant="outline" onClick={() => window.print()}>
                Print
              </Button>
            </div>
          )}
        </section>
      </div>
      <div id="print-root" className="hidden print:block">
        <h1>{batch?.name ?? "Pick list"}</h1>
        <PickRows items={list} />
      </div>
    </div>
  );
}

function PickRows({ items, onTick }: { items: PickItem[]; onTick?: (item: PickItem) => void }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.item_id} className="flex min-h-11 items-center justify-between gap-2 border-b py-2">
          <span>
            {item.name} · need {item.required_qty} · stock {item.stock_qty}
            {item.shortage > 0 ? ` · short ${item.shortage}` : ""} · {item.locations.map((l) => `${l.rack_code}${l.row_no}`).join(", ") || "No location"}
          </span>
          {onTick && (
            <button type="button" className="h-11 min-w-11 rounded border px-3" onClick={() => onTick(item)}>
              {item.picked_qty >= item.required_qty ? "Picked" : "Tick"}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
