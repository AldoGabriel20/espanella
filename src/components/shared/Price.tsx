import { id } from "@/content/id";
import { cn } from "@/lib/utils";

/** Buyer price format: `Rp150.000`, no space (file 06 section 4). Whole rupiah only. */
export function formatRupiah(amount: number): string {
  return `Rp${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(Math.round(amount))}`;
}

type Props = {
  price: number;
  /** When set and below `price`, this is the price to pay and `price` is struck through. */
  salePrice?: number | null;
  className?: string;
};

export function Price({ price, salePrice, className }: Props) {
  const onSale = salePrice != null && salePrice < price;
  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2 tabular-nums", className)}>
      {onSale ? (
        <>
          <span className="sr-only">{id.ui.priceNow}</span>
          <span className="font-semibold text-accent">{formatRupiah(salePrice)}</span>
          <span className="sr-only">{id.ui.priceWas}</span>
          <s className="text-sm text-muted-foreground">{formatRupiah(price)}</s>
        </>
      ) : (
        <span className="font-semibold">{formatRupiah(price)}</span>
      )}
    </span>
  );
}
