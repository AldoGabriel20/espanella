/**
 * Pure session-refresh helpers. Safe to import from Edge middleware
 * (no next/headers). Cookie names and options must stay aligned with
 * src/lib/auth/cookies.ts.
 */

export const ACCESS_TOKEN_COOKIE = "lz_access_token";
export const REFRESH_TOKEN_COOKIE = "lz_refresh_token";
export const ACCESS_EXPIRY_COOKIE = "lz_access_exp";

export const ACCESS_TOKEN_MAX_AGE = 60 * 60 * 24; // 1 day
export const REFRESH_TOKEN_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

/** Refresh when the access token is missing or within this many seconds of expiry. */
export const REFRESH_SKEW_SECONDS = 60;

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  /** Unix timestamp (seconds) when the access token expires */
  accessExpiresAt: number;
};

export function sessionCookieBase(isProd: boolean) {
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax" as const,
    path: "/",
  };
}

export function parseExpiry(raw: string | undefined | null): number | null {
  if (!raw) return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * True when a refresh cookie exists and the access token is gone or near expiry.
 * Access cookie maxAge matches the JWT TTL, so expiry often means the cookie
 * is already absent — that is still a refresh, not a logout.
 */
export function shouldRefreshAccessToken(input: {
  hasAccessToken: boolean;
  hasRefreshToken: boolean;
  accessExpiresAt: number | null;
  nowSeconds: number;
}): boolean {
  if (!input.hasRefreshToken) return false;
  if (!input.hasAccessToken) return true;
  if (input.accessExpiresAt === null) return false;
  return input.accessExpiresAt <= input.nowSeconds + REFRESH_SKEW_SECONDS;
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
