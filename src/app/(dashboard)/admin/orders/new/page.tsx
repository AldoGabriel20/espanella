"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function NewManualOrder() {
  const router = useRouter();
  const [error, setError] = React.useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        channel: "manual",
        customer: { name: form.get("name"), phone: form.get("phone") },
        recipient: { name: form.get("name"), phone: form.get("phone"), address: form.get("address"), city: form.get("city") },
        lines: [{ product_id: form.get("product_id"), quantity: Number(form.get("quantity")), unit_price: Number(form.get("unit_price")) }],
        status: "confirmed",
      }),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      setError(body?.error?.message ?? "Gagal.");
      return;
    }
    router.push(`/admin/orders/${body.data.id}`);
  }

  return (
    <form onSubmit={onSubmit} className="max-w-lg space-y-3">
      <h1 className="font-display text-3xl">Pesanan manual</h1>
      <label className="block">
        Nama
        <Input name="name" required />
      </label>
      <label className="block">
        Telepon
        <Input name="phone" required />
      </label>
      <label className="block">
        Alamat
        <Input name="address" required />
      </label>
      <label className="block">
        Kota
        <Input name="city" required />
      </label>
      <label className="block">
        ID produk
        <Input name="product_id" required />
      </label>
      <label className="block">
        Jumlah
        <Input name="quantity" type="number" defaultValue={1} required />
      </label>
      <label className="block">
        Harga
        <Input name="unit_price" type="number" required />
      </label>
      {error && <p role="alert">{error}</p>}
      <Button type="submit">Buat pesanan</Button>
    </form>
  );
}
