/**
 * Shared helpers for BFF route handlers: path allow list, Origin check,
 * client IP, and error responses in the file 04 shape.
 */

import { timingSafeEqual } from "node:crypto";
import { type NextRequest, NextResponse } from "next/server";

// First path segments the browser may reach through the proxy (file 04).
const ALLOWED_FIRST_SEGMENTS = new Set([
  "auth",
  "orders",
  "custom-requests",
  "public",
  "admin",
  "super",
  "tasks",
]);

/** `path` is the raw part after `/api/`. Rejects empty, dot and slash-bearing segments. */
export function isAllowedPath(path: string): boolean {
  const segments = path.split("/");
  if (!ALLOWED_FIRST_SEGMENTS.has(segments[0])) return false;
  return segments.every((seg) => {
    let s: string;
    try {
      s = decodeURIComponent(seg);
    } catch {
      return false;
    }
    return s !== "" && s !== "." && s !== ".." && !/[\\/]/.test(s);
  });
}

/** Reads are open. Writes need an Origin header that matches this site (file 08 section 4.2). */
export function sameOrigin(request: NextRequest): boolean {
  if (request.method === "GET" || request.method === "HEAD") return true;
  return request.headers.get("origin") === request.nextUrl.origin;
}

export function clientIp(request: NextRequest): string {
  return (
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    ""
  );
}

export function errorResponse(status: number, code: string, message: string): NextResponse {
  return NextResponse.json(
    { error: { code, message, request_id: crypto.randomUUID() } },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

/** Constant-time string compare. A length difference returns early, which only reveals the length. */
export function secretMatches(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function badOrigin(): NextResponse {
  return errorResponse(403, "forbidden", "Origin not allowed.");
}

/** Map a failed backend call to a generic 504 or 502. */
export function backendDown(err: unknown): NextResponse {
  if (err instanceof Error && err.name === "TimeoutError") {
    return errorResponse(504, "unavailable", "The server took too long to answer.");
  }
  return errorResponse(502, "unavailable", "The server is not reachable.");
}

const RELAYED_HEADERS = [
  "content-type",
  "content-disposition",
  "cache-control",
  "retry-after",
  "ratelimit-limit",
  "ratelimit-remaining",
  "x-request-id",
];

/** Pass a backend response on without reading its body. A redirect becomes a 502. */
export function relay(res: Response): NextResponse {
  if (res.status >= 300 && res.status < 400) {
    return errorResponse(502, "unavailable", "The server sent an unexpected answer.");
  }
  const headers = new Headers();
  for (const name of RELAYED_HEADERS) {
    const value = res.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new NextResponse(res.body, { status: res.status, headers });
}
