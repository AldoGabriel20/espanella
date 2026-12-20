"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { en } from "@/content/en";

export type Crumb = { label: string; href: string };

/** Label for one URL segment. ponytail: a segment with a digit counts as an id ("Detail"); an id with no digit shows as text. Upgrade path: pages pass their title. */
function labelOf(seg: string): string {
  const known = en.shell.labels[seg];
  if (known) return known;
  if (/\d/.test(seg)) return en.shell.detail;
  const words = seg.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function crumbsFor(pathname: string, title?: string): Crumb[] {
  const segs = pathname.split("/").filter(Boolean);
  const crumbs = segs.map((s, i) => ({ label: labelOf(s), href: `/${segs.slice(0, i + 1).join("/")}` }));
  // A page title replaces the last label only when that label is the generic "Detail".
  if (title && crumbs.length && crumbs[crumbs.length - 1].label === en.shell.detail) crumbs[crumbs.length - 1].label = title;
  return crumbs;
}

/** Breadcrumbs from the route: Admin / Products / New. The last one is the current page, not a link. */
export function Breadcrumbs({ title }: { title?: string }) {
  const crumbs = crumbsFor(usePathname(), title);
  return (
    <nav aria-label={en.shell.breadcrumb}>
      <ol className="flex items-center gap-1.5 text-sm">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <li key={c.href} className="flex items-center gap-1.5">
              {i > 0 && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />}
              {last ? (
                <span aria-current="page" className="font-medium text-foreground">
                  {c.label}
                </span>
              ) : (
                <Link href={c.href} className="text-muted-foreground transition-colors hover:text-foreground">
                  {c.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The current page name, shown on phones where the full trail is hidden. */
export function PageName({ title }: { title?: string }) {
  const crumbs = crumbsFor(usePathname(), title);
  return <span className="truncate font-medium">{crumbs[crumbs.length - 1]?.label}</span>;
}
