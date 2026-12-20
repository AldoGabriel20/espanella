import { listProducts } from "./api";
import { toQuery, type ShopParams } from "./params";
import type { PublicProduct } from "./schemas";

export const PAGE_SIZE = 12;

/** Sold-out products go last. Order inside each group is kept. */
export const soldOutLast = <T extends { is_sold_out: boolean }>(xs: T[]): T[] => [...xs.filter((x) => !x.is_sold_out), ...xs.filter((x) => x.is_sold_out)];

/** One page of a list. A page past the end gives the last page. */
export function paginate<T>(xs: T[], page: number, size = PAGE_SIZE): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(xs.length / size));
  const at = Math.min(Math.max(1, page), pages);
  return { items: xs.slice((at - 1) * size, at * size), page: at, pages };
}

export type ShopList = { products: PublicProduct[]; page: number; pages: number; count: number };

/**
 * ponytail: the API cannot sort sold-out last, so we fetch up to 100 matching products and do it here.
 * It holds while a filter matches 100 products or fewer. Upgrade path: a sold-out-last sort in the backend, then real offset paging.
 */
export async function loadShop(params: ShopParams): Promise<ShopList | null> {
  const res = await listProducts(toQuery(params));
  if (!res) return null;
  const all = soldOutLast(res.products);
  const { items, page, pages } = paginate(all, params.page);
  return { products: items, page, pages, count: all.length };
}
