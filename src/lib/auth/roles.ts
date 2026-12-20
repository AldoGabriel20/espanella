import type { UserRole } from "@/types";

/** The API says `super_admin`. The web app uses `super`. */
export function normalizeRole(role: string | undefined): UserRole {
  if (role === "super_admin" || role === "super") return "super";
  if (role === "admin") return "admin";
  return "buyer";
}

/** Admin and super admin share the admin screens. */
export function isAdminRole(role: string | undefined): boolean {
  const next = normalizeRole(role);
  return next === "admin" || next === "super";
}
