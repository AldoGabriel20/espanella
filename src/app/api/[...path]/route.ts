import { type NextRequest } from "next/server";
import { backendFetch } from "@/lib/api/backend";
import {
  backendDown,
  badOrigin,
  clientIp,
  errorResponse,
  isAllowedPath,
  relay,
  sameOrigin,
} from "@/lib/api/proxy-guard";
import { ACCESS_TOKEN_COOKIE } from "@/lib/auth/session-refresh";

// Only these browser headers reach the backend. Authorization, X-Internal-Key
// and X-Client-IP are always set here, never copied.
const FORWARDED_HEADERS = ["content-type", "accept", "idempotency-key"];

async function proxy(request: NextRequest): Promise<Response> {
  const path = request.nextUrl.pathname.slice("/api/".length);
  if (!isAllowedPath(path)) return errorResponse(404, "not_found", "Not found.");
  if (!sameOrigin(request)) return badOrigin();

  const headers = new Headers();
  for (const name of FORWARDED_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  headers.set("X-Client-IP", clientIp(request));

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  try {
    const res = await backendFetch(`/${path}${request.nextUrl.search}`, {
      method: request.method,
      headers,
      ...(hasBody ? { body: request.body, duplex: "half" } : {}),
    } as RequestInit);
    return relay(res);
  } catch (err) {
    return backendDown(err);
  }
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
