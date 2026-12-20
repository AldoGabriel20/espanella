"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { en } from "@/content/en";
import { APP_NAME } from "@/lib/utils/app-config";
import type { UserRole } from "@/types";
import { isActive, navFor } from "./nav-config";

export const SIDEBAR_KEY = "hl_sidebar";

/** Grouped menu for the role. 248 px, or 72 px with icons only. The choice is kept in localStorage. */
export function Sidebar({ role = "buyer", className }: { role?: UserRole; className?: string }) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);

  // The server cannot know the saved choice, so a collapsed menu paints wide first. ponytail: a cookie would avoid the flash.
  React.useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(SIDEBAR_KEY) === "1");
    } catch {
      /* storage blocked: stay expanded */
    }
  }, []);

  const toggle = () => {
    setCollapsed((c) => {
      try {
        window.localStorage.setItem(SIDEBAR_KEY, c ? "0" : "1");
      } catch {
        /* storage blocked or full: it still works in memory */
      }
      return !c;
    });
  };

  const groups = navFor(role);
  return (
    <aside
      data-collapsed={collapsed || undefined}
      className={cn(
        "flex h-full flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 motion-reduce:transition-none",
        collapsed ? "w-[72px]" : "w-[248px]",
        className
      )}
    >
      <div className={cn("flex shrink-0 items-center gap-3 border-b border-sidebar-border py-4", collapsed ? "justify-center px-2" : "px-5")}>
        <Image src="/hachiandlota.png" alt={collapsed ? APP_NAME : ""} width={32} height={32} className="rounded-md object-contain" />
        {!collapsed && <span className="font-display text-lg font-semibold leading-none tracking-wide">{APP_NAME}</span>}
      </div>

      <nav aria-label={role === "buyer" ? en.shell.menu : en.shell.adminMenu} className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-5">
          {groups.map((grp, gi) => (
            <li key={grp.label ?? gi}>
              {grp.label && (collapsed ? <hr className="mx-2 mb-2 border-sidebar-border" /> : <h2 className="mb-2 px-3 font-sans text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/60">{grp.label}</h2>)}
              <ul className="space-y-0.5">
                {grp.items.map((item) => {
                  const active = isActive(pathname, item.href);
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={collapsed ? item.title : undefined}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                          active && "bg-sidebar-accent text-sidebar-foreground",
                          collapsed && "justify-center px-0"
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden />
                        <span className={cn(collapsed && "sr-only")}>{item.title}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      </nav>

      <div className="shrink-0 border-t border-sidebar-border p-3">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={en.shell.toggleSidebar}
          title={en.shell.toggleSidebar}
          className={cn(
            "flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            collapsed && "justify-center px-0"
          )}
        >
          {collapsed ? <PanelLeftOpen className="h-4 w-4" aria-hidden /> : <PanelLeftClose className="h-4 w-4" aria-hidden />}
        </button>
      </div>
    </aside>
  );
}
