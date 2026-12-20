import Link from "next/link";
import { backendFetch } from "@/lib/api/backend";
import { getAccessToken } from "@/lib/auth/cookies";
import { requireAdmin } from "@/lib/auth/session";
import { formatRupiah } from "@/components/shared/Price";

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string; tag?: string }> }) {
  await requireAdmin();
  const { status, tag } = await searchParams;
  const token = await getAccessToken();
  const q = status ? `?status=${encodeURIComponent(status)}` : "";
  const res = await backendFetch(`/orders${q}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const orders = (res.ok
    ? ((await res.json()).data as { id: string; order_no: string; status: string; customer_name: string; ship_by: string; ship_by_tag: string | null; total_amount: number }[])
    : []
  ).filter((o) => !tag || o.ship_by_tag === tag);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl">Pesanan</h1>
        <Link href="/admin/orders/new" className="underline">
          Pesanan manual
        </Link>
      </div>
      <div className="flex gap-2 text-sm">
        {["", "pending", "confirmed", "packed", "shipped"].map((s) => (
          <Link key={s || "all"} href={s ? `/admin/orders?status=${s}` : "/admin/orders"} className="underline">
            {s || "Semua"}
          </Link>
        ))}
      </div>
      <ul className="divide-y">
        {orders.map((o) => (
          <li key={o.id} className="flex justify-between py-3">
            <Link href={`/admin/orders/${o.id}`} className="font-medium hover:underline">
              {o.order_no} · {o.customer_name}
            </Link>
            <span>
              {o.status} · {o.ship_by} {o.ship_by_tag ? `· ${o.ship_by_tag}` : ""} · {formatRupiah(o.total_amount)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
