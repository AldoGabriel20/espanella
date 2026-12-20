import Link from "next/link";
import { backendFetch } from "@/lib/api/backend";
import { getAccessToken } from "@/lib/auth/cookies";
import { requireAdmin } from "@/lib/auth/session";

export default async function AdminCustomRequests() {
  await requireAdmin();
  const token = await getAccessToken();
  const res = await backendFetch("/custom-requests?status=submitted", {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  const rows = res.ok ? ((await res.json()).data as { id: string; title: string; quantity: number; status: string }[]) : [];
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Custom requests</h1>
      {rows.length === 0 ? (
        <p>No requests waiting.</p>
      ) : (
        <ul className="divide-y">
          {rows.map((r) => (
            <li key={r.id} className="flex justify-between py-3">
              <Link href={`/admin/custom-requests/${r.id}`} className="underline">
                {r.title}
              </Link>
              <span>
                {r.quantity} · {r.status}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
