"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRupiah } from "@/components/shared/Price";
import { useCart } from "@/features/cart/CartProvider";
import { clearClientRef, clientRef } from "@/features/checkout/client-ref";
import { applyQuote, quoteCart, type Quote } from "@/features/checkout/quote";

export default function CheckoutPage() {
  const cart = useCart();
  const router = useRouter();
  const [quote, setQuote] = React.useState<Quote | null>(null);
  const [error, setError] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [plan, setPlan] = React.useState<"full" | "dp">("full");

  React.useEffect(() => {
    if (cart.lines.length === 0) return;
    quoteCart(cart.lines)
      .then((q) => {
        setQuote(q);
        for (const line of applyQuote(cart.lines, q)) cart.setQty(line.product_id, line.quantity);
      })
      .catch(() => setError("Harga tidak bisa dimuat. Coba lagi."));
    // Refresh once when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_ref: clientRef(),
        lines: cart.lines.map((l) => ({ product_id: l.product_id, quantity: l.quantity })),
        recipient: {
          name: form.get("name"),
          phone: form.get("phone"),
          address: form.get("address"),
          city: form.get("city"),
          province: form.get("province"),
          postal_code: form.get("postal_code"),
        },
        ship_by: form.get("ship_by") || undefined,
        payment_plan: plan,
        card_request: form.get("card") === "on",
        card_message: form.get("card_message") || undefined,
        buyer_note: form.get("note") || undefined,
      }),
    });
    const body = await res.json().catch(() => null);
    if (res.status === 401) {
      router.push("/login?next=/checkout");
      return;
    }
    if (!res.ok) {
      setError(body?.error?.message ?? "Pesanan gagal.");
      setPending(false);
      return;
    }
    clearClientRef();
    cart.clear();
    router.push(`/checkout/done/${body.data.id}`);
  }

  const subtotal = quote?.items_subtotal ?? cart.subtotal;
  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-xl space-y-4 px-4 py-10">
      <h1 className="font-display text-3xl">Checkout</h1>
      <ul className="space-y-2">
        {cart.lines.map((l) => (
          <li key={l.product_id} className="flex justify-between gap-4">
            <span>
              {l.name} × {l.quantity}
            </span>
            <span>{formatRupiah(l.unit_price * l.quantity)}</span>
          </li>
        ))}
      </ul>
      <p className="font-semibold">Subtotal {formatRupiah(subtotal)}</p>
      <p className="text-sm text-muted-foreground">Ongkir dikonfirmasi admin setelah pesanan dibuat.</p>
      {quote?.issues.map((issue) => (
        <p key={issue.product_id + issue.code} role="alert">
          {issue.message}
        </p>
      ))}
      <label className="block">Nama penerima<Input name="name" required /></label>
      <label className="block">Telepon<Input name="phone" required /></label>
      <label className="block">Alamat<Input name="address" required /></label>
      <label className="block">Kota<Input name="city" required /></label>
      <label className="block">Provinsi<Input name="province" /></label>
      <label className="block">Kode pos<Input name="postal_code" /></label>
      <label className="block">Tanggal kirim<Input name="ship_by" type="date" /></label>
      <fieldset className="space-y-2">
        <legend>Pembayaran</legend>
        <label className="flex gap-2">
          <input type="radio" name="plan" checked={plan === "full"} onChange={() => setPlan("full")} /> Bayar penuh
        </label>
        <label className="flex gap-2">
          <input type="radio" name="plan" checked={plan === "dp"} onChange={() => setPlan("dp")} /> Uang muka
        </label>
      </fieldset>
      <label className="flex gap-2">
        <input type="checkbox" name="card" /> Kartu ucapan
      </label>
      <label className="block">Pesan kartu<Input name="card_message" maxLength={300} /></label>
      <label className="block">Catatan<Input name="note" /></label>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" pill size="lg" disabled={pending || cart.lines.length === 0 || (quote?.issues.length ?? 0) > 0}>
        {pending ? "Mengirim…" : "Buat pesanan"}
      </Button>
    </form>
  );
}
