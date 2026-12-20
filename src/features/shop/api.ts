import { z } from "zod";
import { backendFetch } from "@/lib/api/backend";
import {
  MetaSchema,
  PublicBannerSchema,
  PublicDetailSchema,
  PublicProductSchema,
  PublicStoreSchema,
  type PublicBanner,
  type PublicDetail,
  type PublicProduct,
  type PublicStore,
} from "./schemas";

// Public pages cache their data for 60 seconds and refresh by tag (T5.5).
export type CacheTag = "catalog" | "content";
const REVALIDATE_SECONDS = 60;

/** Status and parsed JSON of a public call, or null when the call could not be made at all. */
export async function publicRequest(path: string, tags: CacheTag[]): Promise<{ status: number; body: unknown } | null> {
  try {
    // No cookie and no Authorization: these routes are public (file 04 section 4).
    const res = await backendFetch(`/public${path}`, { next: { revalidate: REVALIDATE_SECONDS, tags } });
    const body = await res.json().catch(() => null);
    return { status: res.status, body };
  } catch {
    return null;
  }
}

/** Parsed `{data}` of a public call, or null on any failure (network, 4xx, 5xx, redirect, bad JSON). */
export async function publicFetch<T extends z.ZodTypeAny>(path: string, schema: T, tags: CacheTag[]): Promise<z.infer<T> | null> {
  const res = await publicRequest(path, tags);
  if (!res || res.status !== 200) return null;
  const parsed = z.object({ data: schema }).safeParse(res.body);
  return parsed.success ? (parsed.data as { data: z.infer<T> }).data : null;
}

export const getStore = (): Promise<PublicStore | null> => publicFetch("/store", PublicStoreSchema, ["content"]);

export const getBanners = async (): Promise<PublicBanner[]> => (await publicFetch("/banners", z.array(PublicBannerSchema).nullable(), ["content"])) ?? [];

export type ProductQuery = {
  type?: "hamper" | "single";
  tag?: string;
  q?: string;
  in_stock?: boolean;
  sort?: string;
  limit?: number;
  offset?: number;
};

export function productQueryString(q: ProductQuery): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== "" && v !== false) p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Published products. Null when the call fails, so a page can show its own error or hide a row. */
export async function listProducts(q: ProductQuery): Promise<{ products: PublicProduct[]; total: number } | null> {
  const res = await publicRequest(`/products${productQueryString(q)}`, ["catalog"]);
  if (!res || res.status !== 200) return null;
  const parsed = z.object({ data: z.array(PublicProductSchema).nullable(), meta: MetaSchema }).safeParse(res.body);
  return parsed.success ? { products: parsed.data.data ?? [], total: parsed.data.meta.total } : null;
}

export type ProductResult = { status: "ok"; product: PublicDetail } | { status: "notfound" } | { status: "error" };

export async function getProduct(slug: string): Promise<ProductResult> {
  const res = await publicRequest(`/products/${encodeURIComponent(slug)}`, ["catalog"]);
  if (!res) return { status: "error" };
  if (res.status === 404) return { status: "notfound" };
  if (res.status !== 200) return { status: "error" };
  const parsed = z.object({ data: PublicDetailSchema }).safeParse(res.body);
  return parsed.success ? { status: "ok", product: parsed.data.data } : { status: "error" };
}
