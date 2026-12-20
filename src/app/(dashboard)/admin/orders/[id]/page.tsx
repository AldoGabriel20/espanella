import { backendFetch } from "@/lib/api/backend";
import { getAccessToken } from "@/lib/auth/cookies";
import { requireAdmin } from "@/lib/auth/session";
import { formatRupiah } from "@/components/shared/Price";
import { AdminOrderActions } from "@/features/orders/AdminOrderActions";

export default async function AdminOrderDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const token = await getAccessToken();
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await backendFetch(`/orders/${id}`, { headers });
  if (!res.ok) return <p>Pesanan tidak ditemukan.</p>;
  const order = (await res.json()).data as {
    order_no: string;
    status: string;
    total_amount: number;
    delivery_fee: number | null;
    lines: { product_name: string; quantity: number; components?: { name: string; qty_per_unit: number }[] }[];
  };
  const versions = await backendFetch(`/orders/${id}/invoices`, { headers });
  const invoices = versions.ok ? ((await versions.json()).data as { version: number; status: string; number: string }[]) : [];
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">{order.order_no}</h1>
      <p>{order.status}</p>
      <ul>
        {order.lines.map((l) => (
          <li key={l.product_name}>
            {l.product_name} × {l.quantity}
            {l.components?.map((c) => (
              <span key={c.name} className="block text-sm text-muted-foreground">
                {c.name} × {c.qty_per_unit}
              </span>
            ))}
          </li>
        ))}
      </ul>
      <p>Ongkir: {order.delivery_fee == null ? "Belum diisi" : formatRupiah(order.delivery_fee)}</p>
      <p>{formatRupiah(order.total_amount)}</p>
      <AdminOrderActions id={id} status={order.status} />
      <h2 className="font-display text-xl">Invoice</h2>
      <ul>
        {invoices.map((inv) => (
          <li key={inv.version}>
            {inv.number} v{inv.version} · {inv.status}
          </li>
        ))}
      </ul>
    </div>
  );
}
