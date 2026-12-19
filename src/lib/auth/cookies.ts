/**
 * Session cookie utilities for Leuzien BFF auth.
 *
 * All token storage is server-side only via HttpOnly, Secure, SameSite=Lax cookies.
 * Client components never receive raw token values.
 *
 * Cookie names/options live in session-refresh.ts so Edge middleware can
 * set the same cookies without importing next/headers.
 */

import { cookies } from "next/headers";
import {
  ACCESS_EXPIRY_COOKIE,
  ACCESS_TOKEN_COOKIE,
  ACCESS_TOKEN_MAX_AGE,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_MAX_AGE,
  parseExpiry,
  sessionCookieBase,
  type TokenPair,
} from "@/lib/auth/session-refresh";

export type { TokenPair };

const isProd = process.env.NODE_ENV === "production";

/**
 * Write access + refresh tokens into secure HttpOnly cookies.
 * Must only be called from Route Handlers, Server Actions, or middleware —
 * Next 14 throws if this runs during a Server Component render.
 */
export function setSessionCookies(tokens: TokenPair): void {
  const cookieStore = cookies();
  const base = sessionCookieBase(isProd);

  cookieStore.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
    ...base,
    maxAge: ACCESS_TOKEN_MAX_AGE,
  });

  cookieStore.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
    ...base,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });

  cookieStore.set(ACCESS_EXPIRY_COOKIE, String(tokens.accessExpiresAt), {
    ...base,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
}

/**
 * Read the stored access token. Returns null if absent.
 */
export function getAccessToken(): string | null {
  return cookies().get(ACCESS_TOKEN_COOKIE)?.value ?? null;
}

/**
 * Read the stored refresh token. Returns null if absent.
 */
export function getRefreshToken(): string | null {
  return cookies().get(REFRESH_TOKEN_COOKIE)?.value ?? null;
}

/**
 * Returns true if a session exists (access token cookie is present).
 */
export function hasSession(): boolean {
  return Boolean(cookies().get(ACCESS_TOKEN_COOKIE)?.value);
}

/**
 * Clear all session cookies. Call this on logout or failed refresh.
 */
export function clearSessionCookies(): void {
  const cookieStore = cookies();
  cookieStore.delete(ACCESS_TOKEN_COOKIE);
  cookieStore.delete(REFRESH_TOKEN_COOKIE);
  cookieStore.delete(ACCESS_EXPIRY_COOKIE);
}

/**
 * Decode the numeric Unix expiry from the expiry cookie.
 * Returns null if absent or unparseable.
 */
export function getAccessTokenExpiry(): number | null {
  return parseExpiry(cookies().get(ACCESS_EXPIRY_COOKIE)?.value);
}
