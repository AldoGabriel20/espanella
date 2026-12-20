// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_SKEW_SECONDS,
  REFRESH_TOKEN_COOKIE,
  accessMaxAge,
  refreshSession,
  rewriteCookieHeader,
} from "@/lib/auth/session-refresh";

const ok = {
  data: { access_token: "at-2", refresh_token: "rt-2", token_type: "Bearer", expires_in: 900 },
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv("BACKEND_URL", "http://backend.test");
  vi.stubEnv("INTERNAL_KEY", "test-internal-key");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("cookie names and lifetime", () => {
  it("uses the dev names outside production", () => {
    expect(ACCESS_TOKEN_COOKIE).toBe("hl_at");
    expect(REFRESH_TOKEN_COOKIE).toBe("hl_rt");
  });

  it("drops the access cookie before the token expires", () => {
    expect(accessMaxAge(900)).toBe(900 - REFRESH_SKEW_SECONDS);
  });

  it("never returns a zero or negative max age", () => {
    expect(accessMaxAge(20)).toBe(1);
    expect(accessMaxAge(0)).toBe(1);
  });
});

describe("refreshSession", () => {
  it("returns new tokens and sends the internal key", async () => {
    fetchMock.mockResolvedValue(json(ok));
    const result = await refreshSession("rt-1");
    expect(result).toEqual({
      tokens: { accessToken: "at-2", refreshToken: "rt-2", expiresIn: 900 },
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/auth/refresh");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("X-Internal-Key")).toBe("test-internal-key");
    expect(JSON.parse(init.body)).toEqual({ refresh_token: "rt-1" });
  });

  it("shares one backend call between parallel callers (race)", async () => {
    fetchMock.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 5));
      return json(ok);
    });
    const results = await Promise.all(
      Array.from({ length: 5 }, () => refreshSession("rt-1"))
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (const r of results) expect(r).toEqual({ tokens: expect.objectContaining({ accessToken: "at-2" }) });
  });

  it("does not share a call between different refresh tokens", async () => {
    fetchMock.mockImplementation(async () => json(ok));
    await Promise.all([refreshSession("rt-a"), refreshSession("rt-b")]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each([400, 401])("returns invalid when the backend says %i", async (status) => {
    fetchMock.mockResolvedValue(json({ error: { code: "unauthenticated" } }, status));
    expect(await refreshSession("rt-1")).toBe("invalid");
  });

  it.each([429, 500, 503])("returns unavailable on %i", async (status) => {
    fetchMock.mockResolvedValue(json({}, status));
    expect(await refreshSession("rt-1")).toBe("unavailable");
  });

  it("returns unavailable on a network error", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    expect(await refreshSession("rt-1")).toBe("unavailable");
  });

  it("returns unavailable when a 200 body has no tokens", async () => {
    fetchMock.mockResolvedValue(json({ data: {} }));
    expect(await refreshSession("rt-1")).toBe("unavailable");
  });

  it("allows a new call after the first one finished", async () => {
    fetchMock.mockImplementation(async () => json(ok));
    await refreshSession("rt-1");
    await refreshSession("rt-1");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe("rewriteCookieHeader", () => {
  it("replaces and adds cookies", () => {
    const out = rewriteCookieHeader("a=1; hl_at=old", { hl_at: "new", hl_rt: "r" });
    expect(out).toBe("a=1; hl_at=new; hl_rt=r");
  });

  it("copes with an empty header", () => {
    expect(rewriteCookieHeader("", { x: "1" })).toBe("x=1");
  });
});
