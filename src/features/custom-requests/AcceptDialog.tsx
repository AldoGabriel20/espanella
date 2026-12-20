"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { assertFinished, type CatalogItem } from "./components";

export function AcceptDialog({ id }: { id: string }) {
  const router = useRouter();
  const [items, setItems] = React.useState<CatalogItem[]>([]);
  const [itemId, setItemId] = React.useState("");
  const [error, setError] = React.useState("");
  const [reason, setReason] = React.useState("");

  React.useEffect(() => {
    fetch("/api/admin/items?kind=finished&limit=100")
      .then((r) => r.json())
      .then((body) => setItems((body.data ?? []) as CatalogItem[]))
      .catch(() => setError("Could not load items."));
  }, []);

  async function accept(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const problem = assertFinished(items, itemId);
    if (problem) {
      setError(problem);
      return;
    }
    const form = new FormData(e.currentTarget);
    const res = await fetch(`/api/custom-requests/${id}/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lines: [
          {
            custom_description: form.get("description"),
            quantity: Number(form.get("quantity")),
            unit_price: Number(form.get("unit_price")),
            components: [{ item_id: itemId, qty_per_unit: Number(form.get("qty_per_unit") || 1) }],
          },
        ],
        ship_by: form.get("ship_by"),
        payment_plan: form.get("payment_plan") || "full",
      }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setError(body?.error?.message ?? "Accept failed.");
      return;
    }
    router.push(`/admin/orders/${body.data.order_id}`);
  }

  async function reject() {
    const res = await fetch(`/api/custom-requests/${id}/reject`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    if (res.ok) router.push("/admin/custom-requests");
    else setError("Reject failed.");
  }

  return (
    <div className="space-y-6">
      <form onSubmit={accept} className="max-w-lg space-y-3">
        <h2 className="font-display text-xl">Accept</h2>
        <label className="block">
          Description
          <Input name="description" required />
        </label>
        <label className="block">
          Quantity
          <Input name="quantity" type="number" defaultValue={1} required />
        </label>
        <label className="block">
          Unit price
          <Input name="unit_price" type="number" required />
        </label>
        <label className="block">
          Finished item
          <select className="mt-1 h-10 w-full rounded-md border px-3" value={itemId} onChange={(e) => setItemId(e.target.value)} required>
            <option value="">Choose</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          Qty per unit
          <Input name="qty_per_unit" type="number" defaultValue={1} />
        </label>
        <label className="block">
          Ship by
          <Input name="ship_by" type="date" required />
        </label>
        <label className="block">
          Payment plan
          <select name="payment_plan" className="mt-1 h-10 w-full rounded-md border px-3" defaultValue="full">
            <option value="full">Full</option>
            <option value="dp">DP</option>
          </select>
        </label>
        {error && <p role="alert">{error}</p>}
        <Button type="submit">Accept and create order</Button>
      </form>
      <div className="max-w-lg space-y-2">
        <label className="block">
          Reject reason
          <Input value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        <Button type="button" variant="outline" onClick={reject}>
          Reject
        </Button>
      </div>
    </div>
  );
}
