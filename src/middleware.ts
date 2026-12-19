import { type NextRequest, NextResponse } from "next/server";
import {
  ACCESS_EXPIRY_COOKIE,
  ACCESS_TOKEN_COOKIE,
  ACCESS_TOKEN_MAX_AGE,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_MAX_AGE,
  parseExpiry,
  rewriteCookieHeader,
  sessionCookieBase,
  shouldRefreshAccessToken,
  type TokenPair,
} from "@/lib/auth/session-refresh";

const BACKEND_URL = process.env.BACKEND_URL ?? "http://localhost:8080/api/v1";
const isProd = process.env.NODE_ENV === "production";

const SKIP_REFRESH_PREFIXES = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/logout",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
];

function isProtectedPage(pathname: string): boolean {
  return (
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/catalog") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/about")
  );
}

function shouldSkipRefresh(pathname: string): boolean {
  return SKIP_REFRESH_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

type RefreshResponse = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
};

// ponytail: in-process only. Separate Edge isolates still race. Keyed by
// refresh token so two users on one isolate cannot share a flight.
const refreshInFlight = new Map<string, Promise<TokenPair | null>>();

async function refreshSession(refreshToken: string): Promise<TokenPair | null> {
  const existing = refreshInFlight.get(refreshToken);
  if (existing) return existing;

  const flight = (async (): Promise<TokenPair | null> => {
    try {
      const res = await fetch(`${BACKEND_URL}/auth/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Request-ID": crypto.randomUUID(),
        },
        body: JSON.stringify({ refresh_token: refreshToken }),
        cache: "no-store",
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as RefreshResponse;
      if (!data.access_token || !data.refresh_token || !data.expires_in) {
        return null;
      }
      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        accessExpiresAt: Math.floor(Date.now() / 1000) + data.expires_in,
      };
    } catch {
      return null;
    }
  })().finally(() => {
    refreshInFlight.delete(refreshToken);
  });

  refreshInFlight.set(refreshToken, flight);
  return flight;
}

function applySessionCookies(res: NextResponse, tokens: TokenPair): void {
  const base = sessionCookieBase(isProd);
  res.cookies.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
    ...base,
    maxAge: ACCESS_TOKEN_MAX_AGE,
  });
  res.cookies.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
    ...base,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
  res.cookies.set(ACCESS_EXPIRY_COOKIE, String(tokens.accessExpiresAt), {
    ...base,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
}

function clearSessionCookies(res: NextResponse): void {
  res.cookies.delete(ACCESS_TOKEN_COOKIE);
  res.cookies.delete(REFRESH_TOKEN_COOKIE);
  res.cookies.delete(ACCESS_EXPIRY_COOKIE);
}

function nextWithTokens(request: NextRequest, tokens: TokenPair): NextResponse {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(
    "cookie",
    rewriteCookieHeader(request.headers.get("cookie") ?? "", {
      [ACCESS_TOKEN_COOKIE]: tokens.accessToken,
      [REFRESH_TOKEN_COOKIE]: tokens.refreshToken,
      [ACCESS_EXPIRY_COOKIE]: String(tokens.accessExpiresAt),
    })
  );
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  applySessionCookies(res, tokens);
  return res;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (shouldSkipRefresh(pathname)) {
    return NextResponse.next();
  }

  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  const needsRefresh = shouldRefreshAccessToken({
    hasAccessToken: Boolean(accessToken),
    hasRefreshToken: Boolean(refreshToken),
    accessExpiresAt: parseExpiry(request.cookies.get(ACCESS_EXPIRY_COOKIE)?.value),
    nowSeconds: Math.floor(Date.now() / 1000),
  });

  if (!needsRefresh) {
    return NextResponse.next();
  }

  const tokens = await refreshSession(refreshToken as string);
  if (!tokens) {
    const res = isProtectedPage(pathname)
      ? NextResponse.redirect(new URL("/login", request.url))
      : NextResponse.next();
    clearSessionCookies(res);
    return res;
  }

  return nextWithTokens(request, tokens);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
