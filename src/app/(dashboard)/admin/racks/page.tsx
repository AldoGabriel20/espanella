"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { needsReleaseConfirm, type HistoryRow, type Rack } from "@/features/racks/types";

export default function RacksPage() {
  const [racks, setRacks] = React.useState<Rack[]>([]);
  const [error, setError] = React.useState("");
  const [history, setHistory] = React.useState<HistoryRow[] | null>(null);
  const [pendingRelease, setPendingRelease] = React.useState<{ rackId: string; row: number; itemId: string; name: string } | null>(null);
  const [assign, setAssign] = React.useState<{ rackId: string; row: number } | null>(null);
  const [itemId, setItemId] = React.useState("");

  const load = React.useCallback(() => {
    fetch("/api/admin/racks")
      .then((r) => r.json())
      .then((body) => setRacks(body.data ?? []))
      .catch(() => setError("Could not load racks."));
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function openHistory(rackId: string, row: number) {
    const res = await fetch(`/api/admin/racks/${rackId}/slots/${row}/history`);
    const body = await res.json();
    setHistory(body.data ?? []);
  }

  async function release(force: boolean) {
    if (!pendingRelease) return;
    const res = await fetch(`/api/admin/racks/${pendingRelease.rackId}/release`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ row_no: pendingRelease.row, item_id: pendingRelease.itemId, force }),
    });
    setPendingRelease(null);
    if (!res.ok) setError("Release failed.");
    else load();
  }

  async function doAssign() {
    if (!assign) return;
    const res = await fetch(`/api/admin/racks/${assign.rackId}/assign`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ row_no: assign.row, item_id: itemId }),
    });
    setAssign(null);
    if (!res.ok) setError("Assign failed.");
    else load();
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Racks</h1>
      {error && <p role="alert">{error}</p>}
      {racks.length === 0 && <p>No racks yet.</p>}
      {racks.map((rack) => (
        <section key={rack.id} className="rounded-lg border p-4">
          <h2 className="font-display text-xl">
            Rack {rack.code} · {rack.name} ({rack.row_count} rows)
          </h2>
          <ul className="mt-3 divide-y">
            {rack.slots.map((slot) => (
              <li key={slot.row_no} className="space-y-2 py-3">
                <button type="button" className="font-medium underline" onClick={() => openHistory(rack.id, slot.row_no)}>
                  Row {slot.row_no}
                </button>
                <span className="ml-2 text-sm text-muted-foreground">{slot.status}</span>
                {slot.status === "empty_stock" && <p>Empty stock. Free this row?</p>}
                <div className="flex flex-wrap gap-2">
                  {slot.items.map((item) => (
                    <span key={item.item_id} className="rounded-full border px-3 py-1 text-sm">
                      {item.name} · {item.stock_qty}
                      <button
                        type="button"
                        className="ml-2 underline"
                        onClick={() => {
                          const next = { rackId: rack.id, row: slot.row_no, itemId: item.item_id, name: item.name };
                          if (needsReleaseConfirm(item.stock_qty)) setPendingRelease(next);
                          else {
                            void fetch(`/api/admin/racks/${rack.id}/release`, {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ row_no: slot.row_no, item_id: item.item_id, force: false }),
                            }).then(() => load());
                          }
                        }}
                      >
                        Release
                      </button>
                    </span>
                  ))}
                  {slot.status === "free" && (
                    <Button type="button" variant="outline" onClick={() => setAssign({ rackId: rack.id, row: slot.row_no })}>
                      Assign
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {history && (
        <div role="dialog" aria-label="Slot history" className="rounded-lg border p-4">
          <h2 className="font-display text-xl">Slot history</h2>
          <ul>
            {history.map((row) => (
              <li key={row.item_id + row.assigned_at}>
                {row.name} · assigned {row.assigned_at}
                {row.released_at ? ` · released ${row.released_at}` : " · current"}
              </li>
            ))}
          </ul>
          <Button type="button" variant="outline" onClick={() => setHistory(null)}>
            Close
          </Button>
        </div>
      )}
      {pendingRelease && (
        <div role="dialog" aria-label="Confirm release" className="rounded-lg border p-4">
          <p>
            {pendingRelease.name} still has stock. Release this slot?
          </p>
          <Button type="button" onClick={() => release(true)}>
            Confirm release
          </Button>
          <Button type="button" variant="outline" onClick={() => setPendingRelease(null)}>
            Cancel
          </Button>
        </div>
      )}
      {assign && (
        <div role="dialog" aria-label="Assign item" className="space-y-2 rounded-lg border p-4">
          <label className="block">
            Item ID
            <Input value={itemId} onChange={(e) => setItemId(e.target.value)} />
          </label>
          <Button type="button" onClick={doAssign}>
            Assign
          </Button>
        </div>
      )}
    </div>
  );
}
