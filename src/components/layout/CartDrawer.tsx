"use client";

import * as React from "react";
import Link from "next/link";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { ImagePlaceholder } from "@/components/shared/ImagePlaceholder";
import { Price, formatRupiah } from "@/components/shared/Price";
import { QuantityStepper } from "@/components/shared/QuantityStepper";
import { id } from "@/content/id";
import { useCart } from "@/features/cart/CartProvider";
import { useHistoryClose } from "@/lib/use-history-close";

/** Right drawer with the local cart. Focus goes to the heading on open and returns to the opener on close. */
export function CartDrawer() {
  const cart = useCart();
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  const [message, setMessage] = React.useState("");
  useHistoryClose(cart.drawerOpen, cart.closeDrawer);

  const t = id.cart;
  return (
    <Sheet open={cart.drawerOpen} onOpenChange={(o) => (o ? cart.openDrawer() : cart.closeDrawer())}>
      <SheetContent
        side="right"
        closeLabel={id.public.close}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          titleRef.current?.focus();
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          cart.restoreFocus();
        }}
      >
        <SheetTitle ref={titleRef} tabIndex={-1} className="font-display text-2xl outline-none">
          {t.title}
        </SheetTitle>
        <SheetDescription className="sr-only">{t.description}</SheetDescription>

        {cart.lines.length === 0 ? (
          <div className="space-y-4 py-8 text-center">
            <p className="text-muted-foreground">{t.empty}</p>
            <Button asChild pill size="md" onClick={cart.closeDrawer}>
              <Link href="/shop">{t.shop}</Link>
            </Button>
          </div>
        ) : (
          <ul className="flex-1 divide-y">
            {cart.lines.map((l) => (
              <li key={l.product_id} className="flex gap-3 py-4">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-muted">
                  {l.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element -- small thumbnail from a stored URL of any storage host
                    <img src={l.image_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <ImagePlaceholder name={l.name} />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <Link href={`/shop/${encodeURIComponent(l.slug)}`} onClick={cart.closeDrawer} className="line-clamp-2 font-medium hover:underline">
                    {l.name}
                  </Link>
                  <Price price={l.unit_price} className="text-sm" />
                  <div className="flex items-center justify-between gap-2">
                    <QuantityStepper
                      value={l.quantity}
                      max={l.max_quantity}
                      onChange={(q) => {
                        cart.setQty(l.product_id, q);
                        setMessage(t.updated(l.name, q));
                      }}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11"
                      aria-label={t.remove(l.name)}
                      onClick={() => {
                        cart.remove(l.product_id);
                        setMessage(t.removed(l.name));
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  {l.max_quantity !== null && l.quantity >= l.max_quantity && <p className="text-xs text-muted-foreground">{id.ui.onlyLeft(l.max_quantity)}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}

        <div role="status" aria-live="polite" className="sr-only">
          {message}
        </div>

        {cart.lines.length > 0 && (
          <div className="space-y-3 border-t pt-4">
            <div className="flex items-center justify-between text-lg font-semibold tabular-nums">
              <span>{t.subtotal}</span>
              <span>{formatRupiah(cart.subtotal)}</span>
            </div>
            <Button type="button" pill size="lg" className="w-full" disabled aria-describedby="checkout-soon">
              {t.checkout}
            </Button>
            <p id="checkout-soon" className="text-center text-sm text-muted-foreground">
              {t.checkoutSoon}
            </p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
