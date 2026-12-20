"use client";

import Link from "next/link";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { id } from "@/content/id";

export type NavItem = { label: string; href: string; external?: boolean };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: NavItem[];
  account: { label: string; href: string };
  /** Radix has no trigger here (the button lives in the header), so focus is returned by hand. */
  returnFocus: () => void;
};

/** Left drawer for phones: large links, the theme toggle and the account link. A link click closes it. */
export function PublicMobileMenu({ open, onOpenChange, items, account, returnFocus }: Props) {
  const close = () => onOpenChange(false);
  const link = "flex min-h-12 items-center rounded-md px-2 text-lg font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        closeLabel={id.public.close}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          returnFocus();
        }}
      >
        <SheetTitle className="font-display text-2xl">{id.public.menuTitle}</SheetTitle>
        <SheetDescription className="sr-only">{id.public.mainNav}</SheetDescription>
        <nav aria-label={id.public.mainNav}>
          <ul className="space-y-1">
            {items.map((item) => (
              <li key={item.label}>
                {item.external ? (
                  <a href={item.href} target="_blank" rel="noopener noreferrer" className={link} onClick={close}>
                    {item.label}
                  </a>
                ) : (
                  <Link href={item.href} className={link} onClick={close}>
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
            <li>
              <Link href={account.href} className={link} onClick={close}>
                {account.label}
              </Link>
            </li>
          </ul>
        </nav>
        <div className="mt-auto flex items-center justify-between border-t pt-4">
          <span className="text-sm text-muted-foreground">{id.theme.label}</span>
          <ThemeToggle />
        </div>
      </SheetContent>
    </Sheet>
  );
}
