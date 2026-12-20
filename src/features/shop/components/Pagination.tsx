import Link from "next/link";
import { id } from "@/content/id";
import { cn } from "@/lib/utils";
import { shopHref, type ShopParams } from "../params";

const link = "inline-flex h-11 min-w-11 items-center justify-center rounded-full px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Numbered links. There are at most 9 pages (100 products, 12 each), so every number is shown. */
export function Pagination({ params, page, pages }: { params: ShopParams; page: number; pages: number }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label={id.shop.pagination} className="mt-10">
      <ul className="flex flex-wrap items-center justify-center gap-1">
        {page > 1 && (
          <li>
            <Link href={shopHref(params, { page: page - 1 })} rel="prev" className={cn(link, "hover:bg-muted")}>
              {id.shop.prev}
            </Link>
          </li>
        )}
        {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
          <li key={n}>
            <Link
              href={shopHref(params, { page: n })}
              aria-label={id.shop.page(n)}
              aria-current={n === page ? "page" : undefined}
              className={cn(link, n === page ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
            >
              {n}
            </Link>
          </li>
        ))}
        {page < pages && (
          <li>
            <Link href={shopHref(params, { page: page + 1 })} rel="next" className={cn(link, "hover:bg-muted")}>
              {id.shop.next}
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
}
