import { backendFetch } from "@/lib/api/backend";
import { getAccessToken } from "@/lib/auth/cookies";
import { requireSession } from "@/lib/auth/session";
import { formatRupiah } from "@/components/shared/Price";
import { CancelOrder } from "@/features/checkout/CancelOrder";

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireSession();
  const { id } = await params;
  const token = await getAccessToken();
  const res = await backendFetch(`/orders/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) return <p>Pesanan tidak ditemukan.</p>;
  const order = (await res.json()).data as {
    order_no: string;
    status: string;
    total_amount: number;
    delivery_fee: number | null;
    can_cancel: boolean;
    lines: { product_name: string; quantity: number; line_total: number }[];
  };
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">{order.order_no}</h1>
      <p>{order.status}</p>
      <ul>
        {order.lines.map((l) => (
          <li key={l.product_name}>
            {l.product_name} × {l.quantity} · {formatRupiah(l.line_total)}
          </li>
        ))}
      </ul>
      <p>Ongkir: {order.delivery_fee == null ? "Menunggu konfirmasi" : formatRupiah(order.delivery_fee)}</p>
      <p className="font-semibold">{formatRupiah(order.total_amount)}</p>
      <a href={`/api/download/orders/${id}/invoice`}>Unduh invoice</a>
      {order.can_cancel && <CancelOrder id={id} />}
    </div>
  );
}
