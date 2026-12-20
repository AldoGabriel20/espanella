import { isAdminRole } from "@/lib/auth/roles";

/** A `next` value is safe only when it is a path on this site (file 08 section 4.2). */
export function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

/** Buyers stay on /dashboard until E6 builds /account. */
export function landingFor(role: string | undefined): string {
  return isAdminRole(role) ? "/admin" : "/dashboard";
}
