import { describe, it, expect } from "vitest";
import {
  ACCESS_EXPIRY_COOKIE,
  ACCESS_TOKEN_COOKIE,
  REFRESH_SKEW_SECONDS,
  REFRESH_TOKEN_COOKIE,
  parseExpiry,
  rewriteCookieHeader,
  shouldRefreshAccessToken,
} from "@/lib/auth/session-refresh";

describe("shouldRefreshAccessToken", () => {
  const now = 1_700_000_000;

  it("does not refresh when there is no refresh token", () => {
    expect(
      shouldRefreshAccessToken({
        hasAccessToken: false,
        hasRefreshToken: false,
        accessExpiresAt: now - 10,
        nowSeconds: now,
      })
    ).toBe(false);
  });

  it("refreshes when access cookie is gone but refresh cookie remains", () => {
    expect(
      shouldRefreshAccessToken({
        hasAccessToken: false,
        hasRefreshToken: true,
        accessExpiresAt: now - 10,
        nowSeconds: now,
      })
    ).toBe(true);
  });

  it("refreshes when access token is within the skew window", () => {
    expect(
      shouldRefreshAccessToken({
        hasAccessToken: true,
        hasRefreshToken: true,
        accessExpiresAt: now + REFRESH_SKEW_SECONDS,
        nowSeconds: now,
      })
    ).toBe(true);
  });

  it("does not refresh when access token is still valid", () => {
    expect(
      shouldRefreshAccessToken({
        hasAccessToken: true,
        hasRefreshToken: true,
        accessExpiresAt: now + REFRESH_SKEW_SECONDS + 1,
        nowSeconds: now,
      })
    ).toBe(false);
  });

  it("does not refresh a present access token with no expiry cookie", () => {
    expect(
      shouldRefreshAccessToken({
        hasAccessToken: true,
        hasRefreshToken: true,
        accessExpiresAt: null,
        nowSeconds: now,
      })
    ).toBe(false);
  });
});

describe("parseExpiry", () => {
  it("parses a unix timestamp", () => {
    expect(parseExpiry("1700000000")).toBe(1_700_000_000);
  });

  it("returns null for missing or unparseable values", () => {
    expect(parseExpiry(undefined)).toBeNull();
    expect(parseExpiry("")).toBeNull();
    expect(parseExpiry("nope")).toBeNull();
  });
});

describe("rewriteCookieHeader", () => {
  it("injects new tokens into an existing cookie header", () => {
    const next = rewriteCookieHeader(
      `${ACCESS_TOKEN_COOKIE}=old; other=keep`,
      {
        [ACCESS_TOKEN_COOKIE]: "new-access",
        [REFRESH_TOKEN_COOKIE]: "new-refresh",
        [ACCESS_EXPIRY_COOKIE]: "1700000000",
      }
    );
    expect(next).toContain(`${ACCESS_TOKEN_COOKIE}=new-access`);
    expect(next).toContain(`${REFRESH_TOKEN_COOKIE}=new-refresh`);
    expect(next).toContain(`${ACCESS_EXPIRY_COOKIE}=1700000000`);
    expect(next).toContain("other=keep");
    expect(next).not.toContain("old");
  });

  it("preserves JWT payload characters after the first '='", () => {
    const jwt = "aaa.bbb.ccc=";
    const next = rewriteCookieHeader(`${ACCESS_TOKEN_COOKIE}=stale`, {
      [ACCESS_TOKEN_COOKIE]: jwt,
    });
    expect(next).toBe(`${ACCESS_TOKEN_COOKIE}=${jwt}`);
  });
});
