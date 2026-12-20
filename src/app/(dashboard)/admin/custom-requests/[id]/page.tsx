import { backendFetch } from "@/lib/api/backend";
import { getAccessToken } from "@/lib/auth/cookies";
import { requireAdmin } from "@/lib/auth/session";
import { AcceptDialog } from "@/features/custom-requests/AcceptDialog";

export default async function AdminCustomRequestDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const token = await getAccessToken();
  const res = await backendFetch(`/custom-requests/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  if (!res.ok) return <p>Request not found.</p>;
  const req = (await res.json()).data as { title: string; description: string; quantity: number; status: string };
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">{req.title}</h1>
      <p>{req.description}</p>
      <p>
        Quantity {req.quantity} · {req.status}
      </p>
      {req.status === "submitted" && <AcceptDialog id={id} />}
    </div>
  );
}
