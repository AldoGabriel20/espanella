import * as React from "react";
import { ConfirmProvider } from "@/components/ui/confirm-dialog";
import { ToastProvider } from "@/components/ui/toast";
import { en } from "@/content/en";
import { isAdminRole } from "@/lib/auth/roles";
import type { UserRole } from "@/types";
import { BottomTabBar } from "./BottomTabBar";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";

type AppShellProps = {
  children: React.ReactNode;
  role?: UserRole;
  userName?: string;
  /** Replaces "Detail" in the breadcrumbs for a dynamic page. */
  title?: string;
};

/**
 * The signed-in shell: sidebar from `md`, bottom tab bar below it, top bar with breadcrumbs.
 * Admin and super get `data-area="admin"` (Geist headings, English). A buyer keeps the buyer fonts until E6 replaces those pages.
 */
export function AppShell({ children, role = "buyer", userName = "User", title }: AppShellProps) {
  return (
    <ToastProvider>
      <ConfirmProvider>
        <div data-area={isAdminRole(role) ? "admin" : "buyer"} lang="en" className="flex h-dvh overflow-hidden bg-background">
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:shadow-md focus:ring-2 focus:ring-ring"
          >
            {en.shell.skip}
          </a>
          <div className="hidden md:flex md:shrink-0">
            <Sidebar role={role} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <Topbar role={role} userName={userName} title={title} />
            {/* Bottom padding keeps the last row above the phone tab bar. */}
            <main id="main" tabIndex={-1} className="flex-1 overflow-y-auto pb-[calc(3.5rem+env(safe-area-inset-bottom))] outline-none md:pb-0">
              <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
            </main>
          </div>
          <BottomTabBar role={role} />
        </div>
      </ConfirmProvider>
    </ToastProvider>
  );
}
