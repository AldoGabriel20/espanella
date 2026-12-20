"use client";

import * as React from "react";
import { MessageCircle } from "lucide-react";
import { Price } from "@/components/shared/Price";
import { QuantityStepper } from "@/components/shared/QuantityStepper";
import { QuotaBar } from "@/components/shared/QuotaBar";
import { Button } from "@/components/ui/button";
import { id } from "@/content/id";
import { useCart } from "@/features/cart/CartProvider";
import { absoluteUrl } from "@/lib/seo";
import type { PublicDetail } from "../schemas";
import { whatsappUrl } from "../whatsapp";

/**
 * Price, stock line and the add button. One set of controls: it is fixed at the bottom on phones
 * (the sticky bar) and sits in the page from `lg`.
 */
export function BuyBox({ product: p, whatsapp }: { product: PublicDetail; whatsapp: string | null }) {
  const cart = useCart();
  const [qty, setQty] = React.useState(1);
  const [note, setNote] = React.useState("");
  const max = p.remaining; // null: no limit except 99

  const add = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = cart.add(
      { product_id: p.id, slug: p.slug, name: p.name, unit_price: p.effective_price, image_url: p.primary_image?.url ?? null, max_quantity: max },
      qty
    );
    setNote(r.refused ? id.pdp.cartFull : r.reachedMax ? id.pdp.maxReached : "");
    cart.openDrawer(e.currentTarget);
  };

  const wa = p.is_sold_out ? whatsappUrl(whatsapp, id.pdp.soldOutMessage(p.name, absoluteUrl(`/shop/${encodeURIComponent(p.slug)}`))) : null;

  return (
    <div className="space-y-4">
      <Price price={p.price} salePrice={p.sale_price} className="text-2xl" />
      {p.sales_quota !== null ? (
        <QuotaBar sold={p.sold_count} quota={p.sales_quota} label={id.pdp.soldCount(p.sold_count, p.remaining)} />
      ) : (
        p.sold_count > 0 && <p className="text-sm text-muted-foreground">{id.pdp.soldCount(p.sold_count, null)}</p>
      )}
      {!p.is_sold_out && max !== null && max <= 10 && <p className="text-sm font-medium text-warning">{id.ui.onlyLeft(max)}</p>}
      {wa && (
        <Button asChild variant="outline" className="min-h-11">
          <a href={wa} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="mr-2 h-4 w-4" aria-hidden />
            {id.pdp.contactSoldOut}
          </a>
        </Button>
      )}

      <div
        role="group"
        aria-label={id.pdp.buyBar}
        className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-border bg-background p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:static lg:z-auto lg:border-0 lg:p-0"
      >
        <QuantityStepper value={qty} onChange={setQty} max={max} disabled={p.is_sold_out} />
        <Button type="button" size="lg" pill className="flex-1" disabled={p.is_sold_out} onClick={add}>
          {p.is_sold_out ? id.pdp.soldOut : id.pdp.addToCart}
        </Button>
      </div>
      <p role="status" className="min-h-5 text-sm text-warning">
        {note}
      </p>
    </div>
  );
}
