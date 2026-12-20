"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";

const fields = [
  { key: "order.default_ship_days", label: "Default ship days", unit: "days", help: "Used when the buyer gives no ship date.", min: 1, max: 60 },
  { key: "order.dp_default_percent", label: "DP percent", unit: "%", help: "Default down payment at checkout.", min: 10, max: 90 },
  { key: "order.pack_lead_days", label: "Pack lead days", unit: "days", help: "Days before ship-by to remind and suggest.", min: 0, max: 14 },
  { key: "stock.low_default_threshold", label: "Low stock threshold", unit: "units", help: "Used when an item has no threshold.", min: 0, max: 100000 },
] as const;

export default function SettingsPage() {
  const [values, setValues] = React.useState<Record<string, number>>({});
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((body) => setValues(body.data ?? {}));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    for (const f of fields) {
      const n = Number(values[f.key]);
      if (!Number.isInteger(n) || n < f.min || n > f.max) {
        setError(`${f.label} must be ${f.min} to ${f.max}.`);
        return;
      }
    }
    const body: Record<string, number> = {};
    for (const f of fields) body[f.key] = Number(values[f.key]);
    const res = await fetch("/api/admin/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) setError("Could not save settings.");
    else setError("");
  }

  return (
    <form onSubmit={save} className="max-w-lg space-y-4">
      <h1 className="font-display text-3xl">Settings</h1>
      {error && <p role="alert">{error}</p>}
      {fields.map((f) => (
        <label key={f.key} className="block">
          <span className="font-medium">
            {f.label} ({f.unit})
          </span>
          <input
            type="number"
            className="mt-1 min-h-11 w-full rounded-md border px-2"
            value={values[f.key] ?? ""}
            onChange={(e) => setValues({ ...values, [f.key]: Number(e.target.value) })}
          />
          <span className="text-sm text-muted-foreground">{f.help}</span>
        </label>
      ))}
      <Button type="submit">Save</Button>
    </form>
  );
}
