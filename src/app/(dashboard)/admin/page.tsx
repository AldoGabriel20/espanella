import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Boxes, PackageOpen, ShoppingBag, BarChart3, ClipboardList, Wallet, Building2 } from "lucide-react";
import { APP_NAME } from "@/lib/utils/app-config";

export const metadata: Metadata = {
  title: "Admin",
};

const adminCards = [
  {
    title: "Inventory",
    description: "Create, edit, and monitor catalog items.",
    icon: Boxes,
    href: "/admin/items",
  },
  {
    title: "Products",
    description: "Manage the hampers and single products shown in the shop.",
    icon: PackageOpen,
    href: "/admin/products",
  },
  {
    title: "Orders",
    description: "Update order statuses and generate invoices.",
    icon: ShoppingBag,
    href: "/admin/orders",
  },
  {
    title: "Stock Audit",
    description: "Review all stock movements and audit history.",
    icon: BarChart3,
    href: "/admin/stock",
  },
  {
    title: "Fulfillment",
    description: "Smart batch recommendations for efficient order processing.",
    icon: ClipboardList,
    href: "/admin/fulfillment",
  },
  {
    title: "Financial",
    description: "Track expenses and view income vs. cost reports.",
    icon: Wallet,
    href: "/admin/financial",
  },
  {
    title: "Content",
    description: "Manage the landing page banners and the store profile.",
    icon: Building2,
    href: "/admin/content",
  },
];

export default function AdminPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Admin"
        description={`Operations workspace for managing the ${APP_NAME} catalog and orders.`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {adminCards.map((card) => {
          const Icon = card.icon;
          return (
            <a key={card.href} href={card.href}>
              <Card className="h-full hover:border-forest/50 hover:shadow-md transition-all group cursor-pointer">
                <CardHeader className="pb-3">
                  <div className="w-10 h-10 rounded-md bg-forest-light flex items-center justify-center mb-3 group-hover:bg-forest group-hover:text-forest-foreground transition-colors">
                    <Icon className="h-5 w-5 text-forest group-hover:text-forest-foreground transition-colors" />
                  </div>
                  <CardTitle className="text-base">{card.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {card.description}
                  </p>
                </CardContent>
              </Card>
            </a>
          );
        })}
      </div>
    </div>
  );
}
