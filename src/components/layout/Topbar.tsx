import * as React from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { isAdminRole } from "@/lib/auth/roles";
import type { UserRole } from "@/types";
import { Breadcrumbs, PageName } from "./Breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { NotificationBell } from "./NotificationBell";

type TopbarProps = {
  role?: UserRole;
  userName?: string;
  /** Replaces "Detail" for a dynamic segment. */
  title?: string;
};

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function Topbar({ role = "buyer", userName = "User", title }: TopbarProps) {
  const admin = isAdminRole(role);
  return (
    <header className="sticky top-0 z-30 flex items-center h-14 gap-3 px-4 bg-background border-b border-border">
      <div className="hidden min-w-0 md:block">
        <Breadcrumbs title={title} />
      </div>
      <div className="min-w-0 md:hidden">
        <PageName title={title} />
      </div>

      <div className="flex-1" />

      <div className="flex items-center gap-2">
        {admin && (
          <Badge variant="forest" className="hidden sm:inline-flex text-xs">
            Admin
          </Badge>
        )}

        <ThemeToggle />

        {admin ? (
          <NotificationBell />
        ) : (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Notifications"
            className="text-muted-foreground hover:text-foreground"
          >
            <Bell className="h-4.5 w-4.5" />
          </Button>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              className="relative h-9 w-9 rounded-full focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="User menu"
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback className="text-xs">
                  {getInitials(userName)}
                </AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuLabel>
              <div className="flex flex-col space-y-0.5">
                <p className="text-sm font-medium leading-none">{userName}</p>
                <p className="text-xs leading-none text-muted-foreground capitalize">
                  {role}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/dashboard">Dashboard</Link>
            </DropdownMenuItem>
            {admin && (
              <DropdownMenuItem asChild>
                <Link href="/admin">Admin Panel</Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <LogoutButton />
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
