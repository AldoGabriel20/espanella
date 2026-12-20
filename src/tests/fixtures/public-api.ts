import { vi } from "vitest";
import { json } from "./fake-api";
import { publicBanner, publicDetail, publicProduct, publicStore } from "./products";

type Opts = {
  store?: unknown | Error | number;
  banners?: unknown[] | Error | number;
  /** Products by tag. A number means that HTTP status. */
  tags?: Partial<Record<"featured" | "new" | "sale", unknown[] | number | Error>>;
  /** Every other /public/products call. */
  list?: unknown[] | number;
  total?: number;
  detail?: Record<string, unknown>;
};

/** A fetch stand-in for the public routes. Records every call with its init. */
export function installPublicApi(o: Opts = {}) {
  vi.stubEnv("BACKEND_URL", "http://backend.test");
  vi.stubEnv("INTERNAL_KEY", "test-internal-key");
  const calls: { path: string; search: string; init: RequestInit & { next?: { revalidate?: number; tags?: string[] } } }[] = [];

  const answer = (v: unknown, wrap: (x: unknown) => unknown) => {
    if (v instanceof Error) throw v;
    if (typeof v === "number") return json({ error: { code: "x" } }, v);
    return json(wrap(v));
  };

  const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input);
    const path = url.pathname.replace("/api/v1/public", "");
    calls.push({ path, search: url.search, init: init as never });
    if (path === "/store") return answer(o.store ?? publicStore, (d) => ({ data: d }));
    if (path === "/banners") return answer(o.banners ?? [], (d) => ({ data: d }));
    if (path === "/products") {
      const tag = url.searchParams.get("tag") as "featured" | "new" | "sale" | null;
      const src = tag && o.tags && tag in o.tags ? o.tags[tag] : o.list ?? [];
      return answer(src, (d) => ({ data: d, meta: { total: o.total ?? (d as unknown[]).length, limit: 20, offset: 0 } }));
    }
    const m = path.match(/^\/products\/(.+)$/);
    if (m) {
      const slug = decodeURIComponent(m[1]);
      if (o.detail && slug in o.detail) return answer(o.detail[slug], (d) => ({ data: d }));
      return json({ error: { code: "not_found" } }, 404);
    }
    return json({}, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
  return { fetchMock, calls };
}

export const products = (n: number, over: (i: number) => Record<string, unknown> = () => ({})) =>
  Array.from({ length: n }, (_, i) => publicProduct(`prod-${i}`, { name: `Produk ${i}`, ...over(i) }));

export { publicBanner, publicDetail, publicProduct, publicStore };
