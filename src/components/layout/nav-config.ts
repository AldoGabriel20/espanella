import type { LucideIcon } from "lucide-react";
import { Banknote, Boxes, ClipboardList, LayoutDashboard, LayoutTemplate, Package, PackageOpen, Settings, ShoppingBag, Truck, Users, Warehouse } from "lucide-react";
import { en } from "@/content/en";
import { normalizeRole } from "@/lib/auth/roles";
import type { UserRole } from "@/types";

export type NavEntry = { title: string; href: string; icon: LucideIcon };
export type NavGroup = { label: string | null; items: NavEntry[] };

const n = en.shell.nav;
const g = en.shell.groups;

const BUYER: NavGroup[] = [
  {
    label: null,
    items: [
      { title: n.dashboard, href: "/dashboard", icon: LayoutDashboard },
      { title: n.shop, href: "/shop", icon: Package },
      { title: n.orders, href: "/orders", icon: ShoppingBag },
    ],
  },
];

// Only routes that exist today. A later task adds its own entry (a test fails if a page is missing).
// ponytail: the minimum role lives on the group, not on each entry. Upgrade path: a `min` field per entry when one group needs mixed roles.
const ADMIN: (NavGroup & { superOnly?: boolean })[] = [
  { label: null, items: [{ title: n.dashboard, href: "/admin", icon: LayoutDashboard }] },
  {
    label: g.sell,
    items: [
      { title: n.orders, href: "/admin/orders", icon: ShoppingBag },
      { title: n.customRequests, href: "/admin/custom-requests", icon: Package },
      { title: n.fulfillment, href: "/admin/fulfillment", icon: Truck },
      { title: n.imports, href: "/admin/imports", icon: Package },
    ],
  },
  {
    label: g.catalog,
    items: [
      { title: n.products, href: "/admin/products", icon: PackageOpen },
      { title: n.items, href: "/admin/items", icon: Boxes },
      { title: n.stock, href: "/admin/stock", icon: Warehouse },
      { title: n.racks, href: "/admin/racks", icon: Warehouse },
    ],
  },
  { label: g.money, items: [{ title: n.financial, href: "/admin/financial", icon: Banknote }] },
  { label: g.team, items: [{ title: n.tasks, href: "/admin/tasks", icon: ClipboardList }, { title: n.reminders, href: "/admin/reminders", icon: ClipboardList }] },
  { label: g.site, items: [{ title: n.content, href: "/admin/content", icon: LayoutTemplate }] },
  { label: g.admin, items: [{ title: n.team, href: "/admin/team", icon: Users }, { title: n.settings, href: "/admin/settings", icon: Settings }], superOnly: true },
];

/** The menu for a role. A group with no entries is left out. */
export function navFor(role: UserRole): NavGroup[] {
  if (role === "buyer") return BUYER;
  return ADMIN.filter((grp) => grp.items.length > 0 && (normalizeRole(role) === "super" || !grp.superOnly));
}

export const flatNav = (role: UserRole): NavEntry[] => navFor(role).flatMap((grp) => grp.items);

/** Phone bottom bar: these four plus More. When everything fits in five (the buyer), there is no More. */
const TAB_HREFS = ["/admin", "/admin/orders", "/admin/fulfillment", "/admin/stock"];
export function tabsFor(role: UserRole): { tabs: NavEntry[]; more: NavEntry[] } {
  const all = flatNav(role);
  if (all.length <= 5) return { tabs: all, more: [] };
  return { tabs: all.filter((e) => TAB_HREFS.includes(e.href)), more: all.filter((e) => !TAB_HREFS.includes(e.href)) };
}

/** `/admin` and `/dashboard` match only themselves. Other entries match their whole subtree. */
export const isActive = (pathname: string, href: string): boolean =>
  href === "/admin" || href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
