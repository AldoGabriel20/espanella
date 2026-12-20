import Link from "next/link";
import { backendFetch } from "@/lib/api/backend";
import { getAccessToken } from "@/lib/auth/cookies";
import { requireSession } from "@/lib/auth/session";
import { formatRupiah } from "@/components/shared/Price";

export default async function OrdersPage() {
  await requireSession();
  const token = await getAccessToken();
  const res = await backendFetch("/orders", { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const body = res.ok ? await res.json() : { data: [] };
  const orders = (body.data ?? []) as { id: string; order_no: string; status: string; total_amount: number; ship_by: string }[];
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Pesanan</h1>
      {orders.length === 0 ? (
        <p>Belum ada pesanan.</p>
      ) : (
        <ul className="divide-y">
          {orders.map((o) => (
            <li key={o.id} className="flex justify-between py-3">
              <Link href={`/account/orders/${o.id}`} className="font-medium hover:underline">
                {o.order_no}
              </Link>
              <span>
                {o.status} · {formatRupiah(o.total_amount)} · {o.ship_by}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
