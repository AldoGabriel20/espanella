"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis } from "lucide-react";
import { DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { en } from "@/content/en";
import { cn } from "@/lib/utils";
import { isActive, type NavEntry } from "./nav-config";

/** The "More" tab and the bottom sheet with the rest of the menu. The tab is the sheet's trigger, so Escape returns focus to it. */
export function MoreSheet({ entries, tabClass }: { entries: NavEntry[]; tabClass: string }) {
  const pathname = usePathname();
  const [open, setOpen] = React.useState(false);
  const here = entries.some((e) => isActive(pathname, e.href));

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" aria-current={here ? "page" : undefined} className={cn(tabClass, here && "text-primary")}>
          <Ellipsis className="h-5 w-5" aria-hidden />
          <span>{en.shell.more}</span>
        </button>
      </DialogTrigger>
      <SheetContent side="bottom" closeLabel={en.toast.close}>
        <SheetTitle>{en.shell.moreTitle}</SheetTitle>
        <SheetDescription className="sr-only">{en.shell.moreTitle}</SheetDescription>
        <ul className="grid gap-1">
          {entries.map((e) => {
            const Icon = e.icon;
            return (
              <li key={e.href}>
                <Link
                  href={e.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(pathname, e.href) ? "page" : undefined}
                  className="flex min-h-12 items-center gap-3 rounded-md px-3 text-base hover:bg-muted aria-[current=page]:bg-muted aria-[current=page]:font-medium"
                >
                  <Icon className="h-5 w-5" aria-hidden />
                  {e.title}
                </Link>
              </li>
            );
          })}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
