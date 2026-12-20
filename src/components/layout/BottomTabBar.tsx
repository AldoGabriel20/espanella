"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { en } from "@/content/en";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";
import { MoreSheet } from "./MoreSheet";
import { isActive, tabsFor } from "./nav-config";

const TAB = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";

/** Phone navigation: up to four tabs and More. Hidden from `md`, where the sidebar shows. */
export function BottomTabBar({ role = "buyer" }: { role?: UserRole }) {
  const pathname = usePathname();
  const { tabs, more } = tabsFor(role);
  return (
    <nav
      aria-label={en.shell.primaryNav}
      className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {tabs.map((t) => {
        const active = isActive(pathname, t.href);
        const Icon = t.icon;
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cn(TAB, active && "text-primary")}>
            <Icon className="h-5 w-5" aria-hidden />
            <span>{t.title}</span>
          </Link>
        );
      })}
      {more.length > 0 && <MoreSheet entries={more} tabClass={TAB} />}
    </nav>
  );
}
