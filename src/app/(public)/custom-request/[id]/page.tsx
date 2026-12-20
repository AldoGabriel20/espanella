import Link from "next/link";
import { backendFetch } from "@/lib/api/backend";
import { getAccessToken } from "@/lib/auth/cookies";

export default async function CustomRequestStatus({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = await getAccessToken();
  if (!token) return <p className="px-4 py-10">Masuk untuk melihat permintaan ini.</p>;
  const res = await backendFetch(`/custom-requests/${id}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return <p className="px-4 py-10">Permintaan tidak ditemukan.</p>;
  const req = (await res.json()).data as {
    status: string;
    title: string;
    reject_reason: string | null;
    order_id: string | null;
  };
  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-10">
      <h1 className="font-display text-3xl">{req.title}</h1>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Terkirim</li>
        <li>{req.status === "submitted" ? "Sedang ditinjau" : "Ditinjau"}</li>
        <li>{req.status === "accepted" ? "Diterima" : req.status === "rejected" ? "Ditolak" : "Menunggu"}</li>
      </ol>
      {req.status === "accepted" && req.order_id && (
        <p>
          <Link href={`/account/orders/${req.order_id}`} className="underline">
            Lihat pesanan dan invoice
          </Link>
        </p>
      )}
      {req.status === "rejected" && (
        <div className="space-y-3">
          <p>{req.reject_reason}</p>
          <Link href="/custom-request" className="underline">
            Buat permintaan baru
          </Link>
        </div>
      )}
    </div>
  );
}
