import type { ProductQuery } from "./api";

export const SORTS = ["-created_at", "price", "-price", "-sold_count", "name"] as const;
export type Sort = (typeof SORTS)[number];
export const TYPES = ["hamper", "single"] as const;
export const TAGS = ["featured", "new", "sale"] as const;

export type ShopParams = {
  type?: (typeof TYPES)[number];
  tag?: (typeof TAGS)[number];
  q: string;
  available: boolean;
  sort: Sort;
  page: number;
};

export const DEFAULTS: ShopParams = { q: "", available: false, sort: "-created_at", page: 1 };

type Raw = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const oneOf = <T extends string>(list: readonly T[], v: string | undefined): T | undefined => list.find((x) => x === v);

/** Read `searchParams`. A repeated key uses its first value. A bad value falls back to its default. */
export function parseParams(sp: Raw): ShopParams {
  const page = first(sp.page);
  return {
    type: oneOf(TYPES, first(sp.type)),
    tag: oneOf(TAGS, first(sp.tag)),
    q: (first(sp.q) ?? "").trim().slice(0, 100),
    available: first(sp.available) === "1",
    sort: oneOf(SORTS, first(sp.sort)) ?? DEFAULTS.sort,
    // Digits only, so "-5", "1e9" and "abc" give page 1. The list clamps a page past the end.
    page: page && /^\d{1,4}$/.test(page) ? Math.max(1, Number(page)) : 1,
  };
}

/** The shop URL for these params. Defaults are left out. A change in any filter resets the page unless `page` is given. */
export function shopHref(current: ShopParams, change: Partial<Omit<ShopParams, "type" | "tag">> & { type?: ShopParams["type"] | null; tag?: ShopParams["tag"] | null } = {}): string {
  const next = { ...current, page: 1, ...change } as ShopParams & { type?: string | null; tag?: string | null };
  const p = new URLSearchParams();
  if (next.type) p.set("type", next.type);
  if (next.tag) p.set("tag", next.tag);
  if (next.q) p.set("q", next.q);
  if (next.available) p.set("available", "1");
  if (next.sort !== DEFAULTS.sort) p.set("sort", next.sort);
  if (next.page > 1) p.set("page", String(next.page));
  const s = p.toString();
  return s ? `/shop?${s}` : "/shop";
}

export const hasFilters = (p: ShopParams) => Boolean(p.type || p.tag || p.q || p.available);

/** The API query. Only parsed, allowed values get here. The list is fetched whole (see list.ts). */
export const toQuery = (p: ShopParams): ProductQuery => ({
  type: p.type,
  tag: p.tag,
  q: p.q || undefined,
  in_stock: p.available,
  sort: p.sort,
  limit: 100,
  offset: 0,
});
