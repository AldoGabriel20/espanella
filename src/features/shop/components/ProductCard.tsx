import Image from "next/image";
import Link from "next/link";
import { CircleX } from "lucide-react";
import { ImagePlaceholder } from "@/components/shared/ImagePlaceholder";
import { Price } from "@/components/shared/Price";
import { QuotaBar } from "@/components/shared/QuotaBar";
import { Tag, isTagName } from "@/components/shared/Tag";
import { id } from "@/content/id";
import { cn } from "@/lib/utils";
import type { PublicProduct } from "../schemas";

const SIZES = "(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw";

/** The whole card is one link (file 06 section 4.1). No nested buttons. */
/** `as` is the name's heading level: h2 on the shop list (right under the h1), h3 inside a titled row. */
export function ProductCard({ product: p, priority = false, as: Heading = "h3", className }: { product: PublicProduct; priority?: boolean; as?: "h2" | "h3"; className?: string }) {
  const tags = p.tags.filter(isTagName);
  return (
    <Link
      href={`/shop/${encodeURIComponent(p.slug)}`}
      data-sold-out={p.is_sold_out || undefined}
      className={cn(
        "group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className
      )}
    >
      <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
        <div className={cn("h-full w-full transition-transform duration-300 group-hover:scale-105", p.is_sold_out && "opacity-60 grayscale")}>
          {p.primary_image ? (
            <Image
              src={p.primary_image.url}
              alt={p.primary_image.alt || p.name}
              fill
              sizes={SIZES}
              priority={priority}
              className="object-cover"
            />
          ) : (
            <ImagePlaceholder name={p.name} type={p.type} />
          )}
        </div>
        {(tags.length > 0 || p.is_sold_out) && (
          <div className="absolute left-2 top-2 flex flex-wrap gap-1">
            {p.is_sold_out && (
              <span className="inline-flex items-center gap-1 rounded-full bg-background px-2.5 py-0.5 text-xs font-semibold text-destructive shadow-sm">
                <CircleX className="h-3 w-3" aria-hidden />
                {id.card.soldOut}
              </span>
            )}
            {tags.map((t) => (
              // The tag colors are translucent tints. A solid backdrop keeps their contrast whatever the photo is.
              <span key={t} className="rounded-full bg-background shadow-sm">
                <Tag name={t} />
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="mt-3 space-y-1">
        <Heading className="font-display line-clamp-2 text-lg font-semibold leading-snug sm:text-xl">{p.name}</Heading>
        {p.short_description && <p className="line-clamp-1 text-sm text-muted-foreground">{p.short_description}</p>}
        <Price price={p.price} salePrice={p.sale_price} />
        <QuotaBar sold={p.sold_count} quota={p.sales_quota} />
      </div>
    </Link>
  );
}
