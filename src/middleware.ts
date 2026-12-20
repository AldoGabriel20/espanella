import { type NextRequest, NextResponse } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  clearSessionCookies,
  refreshSession,
  rewriteCookieHeader,
  setSessionCookies,
} from "@/lib/auth/session-refresh";

// These handle their own tokens, so a refresh here would only race them.
const SKIP_REFRESH_PREFIXES = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/logout",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/auth/refresh",
  "/api/revalidate", // called by the backend with its own secret, no session
];

function isProtectedPage(pathname: string): boolean {
  return (
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/account") ||
    pathname.startsWith("/about")
  );
}

function shouldSkipRefresh(pathname: string): boolean {
  return SKIP_REFRESH_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (shouldSkipRefresh(pathname)) {
    return NextResponse.next();
  }

  // The access cookie expires with the JWT, so "gone" means "refresh".
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  if (!refreshToken || request.cookies.get(ACCESS_TOKEN_COOKIE)?.value) {
    return NextResponse.next();
  }

  const result = await refreshSession(refreshToken);

  if (result === "unavailable") {
    return NextResponse.next();
  }

  if (result === "invalid") {
    const res = isProtectedPage(pathname)
      ? NextResponse.redirect(new URL("/login", request.url))
      : NextResponse.next();
    clearSessionCookies(res);
    return res;
  }

  const { tokens } = result;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(
    "cookie",
    rewriteCookieHeader(request.headers.get("cookie") ?? "", {
      [ACCESS_TOKEN_COOKIE]: tokens.accessToken,
      [REFRESH_TOKEN_COOKIE]: tokens.refreshToken,
    })
  );
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  setSessionCookies(res, tokens);
  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
