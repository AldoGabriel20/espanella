import { useQuery } from "@tanstack/react-query";
import type { CompanyProfile } from "@/types";

const companyKeys = {
  profile: ["company", "profile"] as const,
};

async function fetchCompanyProfile(): Promise<CompanyProfile> {
  const res = await fetch("/api/company-profile");
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: "Failed to load company profile" }));
    throw new Error(err.message ?? "Failed to load company profile");
  }
  return res.json();
}

export function useCompanyProfile(opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: companyKeys.profile,
    queryFn: fetchCompanyProfile,
    staleTime: 60_000, // company profile rarely changes
    retry: false,
    enabled: opts?.enabled ?? true,
  });
}
