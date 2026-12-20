import { useQuery } from "@tanstack/react-query";
import type { AdminSummary } from "@/types";

async function fetchAdminSummary(): Promise<AdminSummary> {
  const res = await fetch("/api/admin/summary");
  if (!res.ok) {
    throw Object.assign(new Error("Failed to fetch admin summary"), { status: res.status });
  }
  const body = await res.json();
  return body.data as AdminSummary;
}

export function useAdminSummary(opts?: { enabled?: boolean }) {
  return useQuery<AdminSummary>({
    queryKey: ["admin", "summary"],
    queryFn: fetchAdminSummary,
    staleTime: 60_000,
    enabled: opts?.enabled ?? true,
  });
}
