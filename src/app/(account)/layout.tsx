import * as React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { requireSession } from "@/lib/auth/session";
import { isAdminRole } from "@/lib/auth/roles";

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // requireSession() redirects to /login if unauthenticated.
  const user = await requireSession();

  return (
    <AppShell role={isAdminRole(user.role) ? "admin" : "user"} userName={user.name}>
      <div lang="id">{children}</div>
    </AppShell>
  );
}
