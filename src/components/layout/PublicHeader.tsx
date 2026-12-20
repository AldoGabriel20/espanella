"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { id } from "@/content/id";
import { useCart } from "@/features/cart/CartProvider";
import { whatsappUrl } from "@/features/shop/whatsapp";
import { cn } from "@/lib/utils";
import { isAdminRole } from "@/lib/auth/roles";
import { useHistoryClose } from "@/lib/use-history-close";
import { PublicMobileMenu, type NavItem } from "./PublicMobileMenu";

type Account = { label: string; href: string };
const SIGNED_OUT: Account = { label: id.public.login, href: "/login" };

/** Asks the BFF who is signed in, once, after paint. The static page never waits for it. */
function useAccount(): Account {
  const [account, setAccount] = React.useState<Account>(SIGNED_OUT);
  React.useEffect(() => {
    let alive = true;
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        const role = body?.data?.role;
        if (alive && role) setAccount({ label: id.public.account, href: isAdminRole(role) ? "/admin" : "/dashboard" });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return account;
}

type Props = { whatsapp: string | null };

export function PublicHeader({ whatsapp }: Props) {
  const pathname = usePathname();
  const cart = useCart();
  const account = useAccount();
  const [scrolled, setScrolled] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const menuButton = React.useRef<HTMLButtonElement>(null);
  useHistoryClose(menuOpen, () => setMenuOpen(false));

  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const n = id.public.nav;
  const custom = whatsappUrl(whatsapp, id.whatsapp.customText);
  const items: NavItem[] = [
    { label: n.shop, href: "/shop" },
    { label: n.hampers, href: "/shop?type=hamper" },
    ...(custom ? [{ label: n.custom, href: custom, external: true }] : []),
    { label: n.about, href: "/#about" },
  ];
  const link = "rounded-md px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <header
      data-scrolled={scrolled}
      className={cn(
        "sticky top-0 z-20 h-14 transition-colors duration-150 lg:h-[72px]",
        scrolled ? "border-b bg-background/90 backdrop-blur" : "border-b border-transparent bg-transparent"
      )}
    >
      <div className="container flex h-full items-center gap-2">
        <Button ref={menuButton} variant="ghost" size="icon" className="h-11 w-11 lg:hidden" aria-label={id.public.menu} onClick={() => setMenuOpen(true)}>
          <Menu className="h-5 w-5" />
        </Button>

        <Link href="/" className="flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Image src="/hachiandlota.png" alt="" width={28} height={28} className="rounded object-contain" />
          <span className="font-display hidden text-xl font-semibold sm:inline">{id.public.brand}</span>
          <span className="sr-only sm:hidden">{id.public.brand}</span>
        </Link>

        <nav aria-label={id.public.mainNav} className="ml-6 hidden lg:block">
          <ul className="flex items-center gap-1">
            {items.map((item) => (
              <li key={item.label}>
                {item.external ? (
                  <a href={item.href} target="_blank" rel="noopener noreferrer" className={link}>
                    {item.label}
                  </a>
                ) : (
                  <Link href={item.href} className={link} aria-current={item.href === "/shop" && pathname.startsWith("/shop") ? "page" : undefined}>
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <div className="hidden lg:flex lg:items-center lg:gap-1">
            <ThemeToggle />
            <Link href={account.href} className={link}>
              {account.label}
            </Link>
          </div>
          <Button variant="ghost" size="icon" className="relative h-11 w-11" aria-label={id.public.cartLabel(cart.count)} onClick={(e) => cart.openDrawer(e.currentTarget)}>
            <ShoppingBag className="h-5 w-5" />
            {cart.count > 0 && (
              <span aria-hidden className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-xs font-semibold text-accent-foreground">
                {cart.count > 99 ? "99+" : cart.count}
              </span>
            )}
          </Button>
        </div>
      </div>

      <PublicMobileMenu open={menuOpen} onOpenChange={setMenuOpen} items={items} account={account} returnFocus={() => menuButton.current?.focus()} />
    </header>
  );
}
