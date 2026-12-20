import type { Metadata } from "next";
import { id } from "@/content/id";
import { loadShop } from "@/features/shop/list";
import { DEFAULTS, hasFilters, parseParams, shopHref } from "@/features/shop/params";
import { social } from "@/lib/seo";
import { Pagination } from "@/features/shop/components/Pagination";
import { ProductCard } from "@/features/shop/components/ProductCard";
import { ShopError } from "@/features/shop/components/ShopError";
import { ShopFilters } from "@/features/shop/components/ShopFilters";
import Link from "next/link";

// The page reads searchParams, so it renders per request. Its data still comes from the 60 second data cache.
export const revalidate = 60;

type Search = Record<string, string | string[] | undefined>;
type Props = { searchParams: Promise<Search> };

/** The plain list and its numbered pages are indexable. Any filter, search or sort is `noindex, follow` and points at `/shop`. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const p = parseParams(await searchParams);
  const filtered = hasFilters(p) || p.sort !== DEFAULTS.sort;
  return {
    title: id.shop.metaTitle,
    description: id.shop.metaDescription,
    ...social({ title: id.shop.metaTitle, description: id.shop.metaDescription, path: !filtered && p.page > 1 ? `/shop?page=${p.page}` : "/shop" }),
    ...(filtered && { robots: { index: false, follow: true } }),
  };
}

export default async function ShopPage({ searchParams }: Props) {
  const params = parseParams(await searchParams);
  const list = await loadShop(params);

  return (
    <div className="container py-8 sm:py-12">
      <h1 className="font-display mb-6 text-4xl font-medium sm:text-5xl">{id.shop.title}</h1>
      <ShopFilters params={params} />
      {list === null ? (
        <ShopError message={id.shop.error} href={shopHref(params, { page: params.page })} label={id.shop.retry} />
      ) : (
        <>
          <p role="status" className="mb-4 mt-6 text-sm text-muted-foreground">
            {id.shop.count(list.count)}
          </p>
          {list.products.length === 0 ? (
            <div className="py-16 text-center">
              <p className="mb-4 text-lg">{id.shop.empty}</p>
              <Link href="/shop" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
                {id.shop.clear}
              </Link>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
              {list.products.map((p, i) => (
                <li key={p.id}>
                  <ProductCard product={p} priority={i < 4} as="h2" />
                </li>
              ))}
            </ul>
          )}
          <Pagination params={params} page={list.page} pages={list.pages} />
        </>
      )}
    </div>
  );
}
