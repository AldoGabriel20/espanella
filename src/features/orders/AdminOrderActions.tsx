"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AdminOrderActions({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const [fee, setFee] = React.useState("");
  const [courier, setCourier] = React.useState("");
  const [tracking, setTracking] = React.useState("");
  const [error, setError] = React.useState("");

  async function send(path: string, method: string, body: unknown) {
    setError("");
    const res = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      setError(data?.error?.message ?? "Gagal.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {status === "pending" && (
        <Button type="button" onClick={() => send(`/api/orders/${id}/status`, "POST", { status: "confirmed" })}>
          Konfirmasi
        </Button>
      )}
      <label className="block">
        Ongkir
        <Input value={fee} onChange={(e) => setFee(e.target.value)} inputMode="numeric" />
      </label>
      <Button type="button" variant="outline" onClick={() => send(`/api/orders/${id}`, "PATCH", { delivery_fee: Number(fee) })}>
        Simpan ongkir
      </Button>
      <label className="block">
        Kurir
        <Input value={courier} onChange={(e) => setCourier(e.target.value)} />
      </label>
      <label className="block">
        Resi
        <Input value={tracking} onChange={(e) => setTracking(e.target.value)} />
      </label>
      <Button type="button" variant="outline" onClick={() => send(`/api/orders/${id}/shipping`, "PATCH", { courier, tracking_no: tracking })}>
        Simpan pengiriman
      </Button>
      {status === "packed" && (
        <Button type="button" onClick={() => send(`/api/orders/${id}/status`, "POST", { status: "shipped", courier, tracking_no: tracking })}>
          Tandai dikirim
        </Button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
