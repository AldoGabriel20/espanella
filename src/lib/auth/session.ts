/**
 * Session resolver — server-side only.
 *
 * getSession() fetches the current user from GET /auth/me using the stored
 * access token. Returns null when unauthenticated, never throws to callers.
 *
 * Use this in Server Components and Server Actions to read the active user.
 * Never call it from client components.
 */

import { hasSession } from "@/lib/auth/cookies";
import { apiFetch } from "@/lib/api/client";
import type { User, UserRole } from "@/types";
import { isAdminRole, normalizeRole } from "@/lib/auth/roles";

// Raw backend response from GET /auth/me (snake_case from auth DTO)
type MeResponse = {
  id: string;
  full_name: string;
  email: string;
  role: string;
  created_at?: string;
  updated_at?: string;
};

function adaptUser(raw: MeResponse): User {
  return {
    id: raw.id,
    name: raw.full_name,
    email: raw.email,
    role: normalizeRole(raw.role),
    createdAt: raw.created_at ?? "",
    updatedAt: raw.updated_at ?? "",
  };
}

/**
 * Returns the current authenticated User, or null if no session exists.
 * Transparently refreshes on 401 (handled inside apiFetch).
 */
function isNextRedirect(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "digest" in err &&
    typeof (err as { digest: unknown }).digest === "string" &&
    (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}

export async function getSession(): Promise<User | null> {
  if (!(await hasSession())) return null;
  try {
    const data = await apiFetch<MeResponse>("/auth/me");
    return adaptUser(data);
  } catch (err) {
    // redirect() throws NEXT_REDIRECT — must not be swallowed as "no session".
    if (isNextRedirect(err)) throw err;
    return null;
  }
}

/**
 * Returns the current user. If unauthenticated, redirects to /login.
 * Use in protected Server Components and layouts.
 */
export async function requireSession(): Promise<User> {
  const { redirect } = await import("next/navigation");
  const user = await getSession();
  if (!user) {
    redirect("/login");
  }
  return user as User;
}

/**
 * Returns the current user. If not admin or super admin, redirects to /dashboard.
 * Use in admin-only Server Components and layouts.
 */
export async function requireAdmin(): Promise<User> {
  const { redirect } = await import("next/navigation");
  const user = await requireSession();
  if (!isAdminRole(user.role)) {
    redirect("/dashboard");
  }
  return user;
}
