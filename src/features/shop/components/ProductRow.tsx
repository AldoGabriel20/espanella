import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { id } from "@/content/id";
import type { PublicProduct } from "../schemas";
import { ProductCard } from "./ProductCard";

type Props = { title: string; href: string; products: PublicProduct[] };

/** A titled row of up to 8 cards. It hides itself when there is nothing to show (no empty heading). */
export function ProductRow({ title, href, products }: Props) {
  if (products.length === 0) return null;
  return (
    <section aria-labelledby={`row-${href.replace(/\W+/g, "-")}`} className="container py-10">
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 id={`row-${href.replace(/\W+/g, "-")}`} className="font-display text-2xl font-medium sm:text-4xl">
          {title}
        </h2>
        <Link href={href} aria-label={id.landing.seeAllLabel(title)} className="inline-flex min-h-11 items-center gap-1 rounded-md text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {id.landing.seeAll}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
      {/* contain-paint: without it the off-screen cards widen the page at some widths, even though the row itself scrolls. */}
      <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 contain-paint md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:contain-none lg:grid-cols-4">
        {products.slice(0, 8).map((p) => (
          <li key={p.id} className="w-[44%] shrink-0 snap-start sm:w-[30%] md:w-auto">
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </section>
  );
}
