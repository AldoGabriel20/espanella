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
