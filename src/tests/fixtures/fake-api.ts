/* eslint-disable @typescript-eslint/no-explicit-any -- test double: bodies are arbitrary JSON */
import { vi } from "vitest";
import { errorBody, finished, finishedDetail, finishedLow, listOf, movement, envelope, rawAlcohol, rawBottle } from "./inventory";

type Ctx = { url: URL; init: RequestInit; body: any };
type Handler = (ctx: Ctx) => Response | Promise<Response>;

export const json = (body: unknown, status = 200) =>
  new Response(body === null ? null : JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** A fetch stand-in that records calls and answers by method and path. The last matching route wins. */
export function fakeApi() {
  const routes: { method: string; match: string | RegExp; handler: Handler }[] = [];
  const calls: { method: string; path: string; search: string; body: any }[] = [];

  const fetch = vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, "http://test");
    const method = init.method ?? "GET";
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    calls.push({ method, path: url.pathname, search: url.search, body });
    for (let i = routes.length - 1; i >= 0; i--) {
      const r = routes[i];
      const hit = typeof r.match === "string" ? url.pathname === r.match : r.match.test(url.pathname);
      if (r.method === method && hit) return r.handler({ url, init, body });
    }
    return json(errorBody("not_found", "no route in test"), 404);
  });

  const on = (method: string, match: string | RegExp, handler: Handler | Response | object, status = 200) => {
    routes.push({
      method,
      match,
      handler: typeof handler === "function" ? (handler as Handler) : () => (handler instanceof Response ? handler : json(handler, status)),
    });
  };

  const writes = () => calls.filter((c) => c.method !== "GET");
  return { fetch, calls, on, writes };
}

export type FakeApi = ReturnType<typeof fakeApi>;

/** Routes that answer like the Go API for the items screen. */
export function withDefaults(api: FakeApi) {
  api.on("GET", "/api/admin/items", ({ url }) => {
    if (url.searchParams.get("kind") === "raw") return json(listOf([rawBottle, rawAlcohol]));
    return json(listOf([finished, finishedLow]));
  });
  api.on("GET", "/api/admin/items/fin-1", envelope(finishedDetail));
  api.on("GET", /\/api\/admin\/items\/[^/]+\/stock-movements/, envelope([movement], { limit: 10, next_cursor: null }));
  return api;
}

import { banner, fin1, fin2, productDetail, productDetail2, productRow, productRow2, store } from "./products";

/** Routes that answer like the Go API for the products screens. */
export function withProductDefaults(api: FakeApi) {
  api.on("GET", "/api/admin/products", () => json({ data: [productRow, productRow2], meta: { total: 2, limit: 20, offset: 0 } }));
  api.on("GET", "/api/admin/products/prod-1", envelope(productDetail));
  api.on("GET", "/api/admin/products/prod-2", envelope(productDetail2));
  api.on("GET", "/api/admin/items", () => json(listOf([fin1, fin2])));
  return api;
}

/** Routes that answer like the Go API for banners and the store profile. */
export function withContentDefaults(api: FakeApi) {
  api.on("GET", "/api/admin/banners", () =>
    json(envelope([
      banner("ban-1", { title: "Christmas", starts_at: "2026-12-20T00:00:00+07:00", ends_at: "2026-12-31T23:59:00+07:00", sort_order: 0 }),
      banner("ban-2", { title: "New in", subtitle: null, cta_label: null, cta_url: null, image_url: "https://storage.test/b2.jpg", sort_order: 1 }),
      banner("ban-3", { title: "Sale", is_active: false, sort_order: 2 }),
    ]))
  );
  api.on("GET", "/api/admin/store", envelope(store));
  return api;
}
