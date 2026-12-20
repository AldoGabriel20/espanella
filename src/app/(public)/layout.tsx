import * as React from "react";
import { CartDrawer } from "@/components/layout/CartDrawer";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { PublicHeader } from "@/components/layout/PublicHeader";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { id } from "@/content/id";
import { CartProvider } from "@/features/cart/CartProvider";
import { getStore } from "@/features/shop/api";

/** The buyer site: skip link, sticky header, main, footer, WhatsApp button and the cart drawer. Indonesian. */
export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  // The footer asks for the same store. Next shares the cached answer.
  const store = await getStore();
  return (
    <div lang="id" data-area="public" className="flex min-h-screen flex-col">
      <CartProvider>
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:shadow-md focus:ring-2 focus:ring-ring"
        >
          {id.public.skip}
        </a>
        <PublicHeader whatsapp={store?.whatsapp ?? null} />
        <main id="content" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <PublicFooter />
        <WhatsAppButton number={store?.whatsapp ?? null} />
        <CartDrawer />
      </CartProvider>
    </div>
  );
}
