"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";

type Preview = {
  import_id: string;
  summary: Record<string, number>;
  unmapped: { external_key: string; label: string; lines: number }[];
  errors: { row: number; code: string; message?: string }[];
};

export default function ImportsPage() {
  const [kind, setKind] = React.useState("shopee_orders");
  const [preview, setPreview] = React.useState<Preview | null>(null);
  const [maps, setMaps] = React.useState<Record<string, string>>({});
  const [products, setProducts] = React.useState<{ id: string; name: string }[]>([]);
  const [history, setHistory] = React.useState<{ id: string; kind: string; file_name: string; status: string }[]>([]);
  const [unmatched, setUnmatched] = React.useState<{ id: string; external_order_id: string; net_amount: number }[]>([]);
  const [result, setResult] = React.useState("");
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    fetch("/api/admin/products?limit=100")
      .then((r) => r.json())
      .then((body) => setProducts((body.data ?? []).map((p: { id: string; name: string }) => ({ id: p.id, name: p.name }))));
    fetch("/api/admin/imports")
      .then((r) => r.json())
      .then((body) => setHistory(body.data ?? []));
    fetch("/api/admin/imports/unmatched")
      .then((r) => r.json())
      .then((body) => setUnmatched(body.data ?? []));
  }, []);

  async function upload(file: File | undefined) {
    if (!file) return;
    const form = new FormData();
    form.set("kind", kind);
    form.set("file", file);
    const res = await fetch("/api/admin/imports/preview", { method: "POST", body: form });
    const body = await res.json();
    if (!res.ok) {
      setError(body?.error?.message ?? "Preview failed.");
      return;
    }
    setPreview(body.data);
    setResult("");
  }

  async function saveMaps() {
    if (!preview) return;
    const res = await fetch(`/api/admin/imports/${preview.import_id}/mappings`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mappings: Object.entries(maps).map(([external_key, product_id]) => ({ external_key, product_id })) }),
    });
    const body = await res.json();
    if (res.ok) setPreview({ ...preview, unmapped: body.data.unmapped ?? [] });
  }

  async function commit() {
    if (!preview) return;
    await saveMaps();
    const res = await fetch(`/api/admin/imports/${preview.import_id}/commit`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const body = await res.json();
    if (!res.ok) {
      setError(body?.error?.message ?? "Commit failed.");
      return;
    }
    setResult(JSON.stringify(body.data.result));
  }

  const blocked = !preview || (preview.errors?.length ?? 0) > 0 || (preview.unmapped ?? []).some((u) => !maps[u.external_key]);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl">Imports</h1>
      {error && <p role="alert">{error}</p>}
      <label className="block">
        Kind
        <select className="mt-1 h-10 rounded-md border px-3" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="shopee_orders">Shopee orders</option>
          <option value="shopee_settlement">Shopee settlement</option>
          <option value="tiktok_orders">TikTok orders</option>
          <option value="tiktok_settlement">TikTok settlement</option>
        </select>
      </label>
      <input type="file" accept=".xlsx" onChange={(e) => upload(e.target.files?.[0])} />
      {preview && (
        <section className="space-y-3">
          <p>
            Rows {preview.summary?.rows ?? 0} · orders {preview.summary?.orders_new ?? preview.summary?.orders ?? 0}
          </p>
          {(preview.errors ?? []).map((err) => (
            <p key={err.row + err.code} role="alert">
              Row {err.row}: {err.message ?? err.code}
            </p>
          ))}
          {(preview.unmapped ?? []).map((u) => (
            <label key={u.external_key} className="block">
              {u.label}
              <select className="mt-1 h-10 w-full rounded-md border px-3" value={maps[u.external_key] ?? ""} onChange={(e) => setMaps((cur) => ({ ...cur, [u.external_key]: e.target.value }))}>
                <option value="">Choose product</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <Button type="button" disabled={blocked} onClick={commit}>
            Commit import
          </Button>
          {result && <p>{result}</p>}
        </section>
      )}
      <section>
        <h2 className="font-display text-xl">History</h2>
        <ul>
          {history.map((row) => (
            <li key={row.id}>
              {row.file_name} · {row.kind} · {row.status}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="font-display text-xl">Unmatched</h2>
        <ul>
          {unmatched.map((row) => (
            <li key={row.id}>
              {row.external_order_id} · {row.net_amount}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
