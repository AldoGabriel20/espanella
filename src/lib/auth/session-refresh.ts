/**
 * Session cookies and token refresh. This file owns refresh: nothing else
 * calls the backend refresh endpoint. Edge safe (no next/headers), so the
 * middleware and route handlers both use it.
 */

import type { NextResponse } from "next/server";
import { backendFetch } from "@/lib/api/backend";

const isProd = process.env.NODE_ENV === "production";

// __Host- needs Secure, which plain-http localhost cannot use in every browser.
export const ACCESS_TOKEN_COOKIE = isProd ? "__Host-hl_at" : "hl_at";
export const REFRESH_TOKEN_COOKIE = "hl_rt";

export const REFRESH_TOKEN_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/** The access cookie expires this many seconds before the JWT does. */
export const REFRESH_SKEW_SECONDS = 30;

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  /** Seconds until the access token expires. */
  expiresIn: number;
};

export function accessMaxAge(expiresIn: number): number {
  return Math.max(expiresIn - REFRESH_SKEW_SECONDS, 1);
}

const cookieBase = { httpOnly: true, secure: isProd, sameSite: "lax" as const, path: "/" };

export function setSessionCookies(res: NextResponse, tokens: TokenPair): void {
  res.cookies.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
    ...cookieBase,
    maxAge: accessMaxAge(tokens.expiresIn),
  });
  res.cookies.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
    ...cookieBase,
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
}

export function clearSessionCookies(res: NextResponse): void {
  res.cookies.delete(ACCESS_TOKEN_COOKIE);
  res.cookies.delete(REFRESH_TOKEN_COOKIE);
}

/** Token fields of a login or refresh response body, or null when they are missing. */
export function parseTokens(body: unknown): TokenPair | null {
  const d = (body as { data?: Record<string, unknown> } | null)?.data;
  if (
    typeof d?.access_token !== "string" ||
    typeof d?.refresh_token !== "string" ||
    typeof d?.expires_in !== "number"
  ) {
    return null;
  }
  return { accessToken: d.access_token, refreshToken: d.refresh_token, expiresIn: d.expires_in };
}

/**
 * tokens: rotated pair. invalid: the backend rejected the refresh token, so
 * the session is over. unavailable: network error, timeout, 429 or 5xx, so
 * the session may still be good (for example a Render cold start).
 */
export type RefreshResult = { tokens: TokenPair } | "invalid" | "unavailable";

// ponytail: in-process only. Separate Edge isolates still race, and reuse
// detection can then revoke the family. Upgrade path: a reuse grace window in
// the backend (T2.1). Keyed by refresh token so two users never share a flight.
const refreshInFlight = new Map<string, Promise<RefreshResult>>();

export function refreshSession(refreshToken: string): Promise<RefreshResult> {
  const existing = refreshInFlight.get(refreshToken);
  if (existing) return existing;

  const flight = (async (): Promise<RefreshResult> => {
    try {
      const res = await backendFetch("/auth/refresh", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: refreshToken }),
      });
      if (res.status === 400 || res.status === 401) return "invalid";
      if (!res.ok) return "unavailable";
      const tokens = parseTokens(await res.json());
      return tokens ? { tokens } : "unavailable";
    } catch {
      return "unavailable";
    }
  })().finally(() => {
    refreshInFlight.delete(refreshToken);
  });

  refreshInFlight.set(refreshToken, flight);
  return flight;
}

export function rewriteCookieHeader(
  cookieHeader: string,
  updates: Record<string, string>
): string {
  const map = new Map<string, string>();
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    map.set(trimmed.slice(0, eq), trimmed.slice(eq + 1));
  }
  for (const [name, value] of Object.entries(updates)) {
    map.set(name, value);
  }
  return Array.from(map.entries())
    .map(([name, value]) => `${name}=${value}`)
    .join("; ");
}
