// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";

const refreshBody = {
  data: { access_token: "at-2", refresh_token: "rt-2", token_type: "Bearer", expires_in: 900 },
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function req(path: string, cookie?: string, method = "GET") {
  return new NextRequest(`https://shop.example${path}`, {
    method,
    headers: cookie ? { cookie } : {},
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

describe("middleware refresh", () => {
  it("TC-REF-01 refreshes once and passes new cookies on", async () => {
    fetchMock.mockResolvedValue(json(refreshBody));
    const res = await middleware(req("/dashboard", "hl_rt=rt-1"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/auth/refresh");
    expect(JSON.parse(init.body)).toEqual({ refresh_token: "rt-1" });
    expect(res.cookies.get("hl_at")?.value).toBe("at-2");
    expect(res.cookies.get("hl_rt")?.value).toBe("rt-2");
    expect(res.headers.get("x-middleware-request-cookie")).toContain("hl_at=at-2");
  });

  it("TC-REF-02 five parallel requests refresh once", async () => {
    fetchMock.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 5));
      return json(refreshBody);
    });
    const results = await Promise.all(
      Array.from({ length: 5 }, () => middleware(req("/dashboard", "hl_rt=rt-1")))
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    for (const res of results) expect(res.cookies.get("hl_at")?.value).toBe("at-2");
  });

  it("TC-REF-03 rejected refresh clears cookies and redirects protected pages", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "unauthenticated" } }, 401));
    const admin = await middleware(req("/admin", "hl_rt=rt-1"));
    expect(admin.status).toBe(307);
    expect(admin.headers.get("location")).toBe("https://shop.example/login");
    expect(admin.headers.get("set-cookie")).toMatch(/hl_rt=;/);

    const pub = await middleware(req("/login", "hl_rt=rt-1"));
    expect(pub.headers.get("location")).toBeNull();
    expect(pub.headers.get("set-cookie")).toMatch(/hl_rt=;/);
  });

  it.each([
    ["timeout", () => Promise.reject(new DOMException("timeout", "TimeoutError"))],
    ["503", () => Promise.resolve(json({}, 503))],
    ["429", () => Promise.resolve(json({}, 429))],
  ])("TC-REF-04 keeps the session when the backend is unavailable (%s)", async (_n, impl) => {
    fetchMock.mockImplementation(impl);
    const res = await middleware(req("/dashboard", "hl_rt=rt-1"));
    expect(res.headers.get("set-cookie")).toBeNull();
    expect(res.headers.get("location")).toBeNull();
  });

  it("TC-REF-05 makes no call when the access token is present", async () => {
    const res = await middleware(req("/dashboard", "hl_at=at-1; hl_rt=rt-1"));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("makes no call when there is no refresh token", async () => {
    await middleware(req("/dashboard"));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    "/api/auth/login",
    "/api/auth/register",
    "/api/auth/logout",
    "/api/auth/forgot-password",
    "/api/auth/reset-password",
    "/api/auth/refresh",
  ])("TC-REF-06 skips refresh for %s", async (path) => {
    await middleware(req(path, "hl_rt=rt-1", "POST"));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
