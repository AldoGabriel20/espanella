/**
 * The only place that reads BACKEND_URL and INTERNAL_KEY. Edge safe (no
 * next/headers), so middleware, route handlers and server components share it.
 */

// Timeout budget: backend 15s/60s < BFF 20s/65s < typical platform 60-100s.
function timeoutMs(path: string): number {
  if (path.includes("financial-report") || path.includes("/invoice")) {
    return Number(process.env.BFF_TIMEOUT_LONG_MS ?? 65_000);
  }
  return Number(process.env.BFF_TIMEOUT_MS ?? 20_000);
}

/** Call `${BACKEND_URL}/api/v1${path}` with the internal key. Never follows redirects. */
export function backendFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const base = (process.env.BACKEND_URL ?? "http://localhost:8080").replace(/\/+$/, "");
  const headers = new Headers(init.headers);
  headers.set("X-Internal-Key", process.env.INTERNAL_KEY ?? "");
  headers.set("X-Request-ID", crypto.randomUUID());
  return fetch(`${base}/api/v1${path}`, {
    ...init,
    headers,
    // Public pages pass `next: { revalidate, tags }` and need the data cache. Everything else is never cached.
    ...(init.next ? {} : { cache: "no-store" as const }),
    redirect: "manual",
    signal: init.signal ?? AbortSignal.timeout(timeoutMs(path)),
  });
}
