import type { UserRole } from "@/types";

/** Admin and super admin share the admin screens. */
export function isAdminRole(role: UserRole): boolean {
  return role === "admin" || role === "super";
}
