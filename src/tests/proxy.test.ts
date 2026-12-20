// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST, PATCH } from "@/app/api/[...path]/route";
import { clientIp, isAllowedPath, sameOrigin } from "@/lib/api/proxy-guard";

const SITE = "https://shop.example";

function req(path: string, init: { method?: string; headers?: Record<string, string>; body?: string } = {}) {
  return new NextRequest(`${SITE}${path}`, init);
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv("BACKEND_URL", "http://backend.test");
  vi.stubEnv("INTERNAL_KEY", "test-internal-key");
  fetchMock = vi.fn().mockResolvedValue(json({ data: [] }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("isAllowedPath", () => {
  it.each(["orders", "orders/1", "auth/me", "custom-requests", "public/products", "admin/items", "super/users", "tasks"])(
    "allows %s",
    (p) => expect(isAllowedPath(p)).toBe(true)
  );

  it.each(["", "internal/tick", "health", "ready", "metrics", "orders//x", "orders/..", "orders/%2e%2e/x", "orders/a%2Fb", "orders/a%5Cb", "orders/%zz"])(
    "rejects %j",
    (p) => expect(isAllowedPath(p)).toBe(false)
  );
});

describe("sameOrigin", () => {
  it("accepts GET without Origin", () => {
    expect(sameOrigin(req("/api/orders"))).toBe(true);
  });
  it("needs a matching Origin on writes", () => {
    expect(sameOrigin(req("/api/orders", { method: "POST", headers: { origin: SITE } }))).toBe(true);
    expect(sameOrigin(req("/api/orders", { method: "POST", headers: { origin: "https://evil.example" } }))).toBe(false);
    expect(sameOrigin(req("/api/orders", { method: "POST" }))).toBe(false);
  });
});

describe("clientIp", () => {
  it("prefers x-real-ip, then the first x-forwarded-for value", () => {
    expect(clientIp(req("/", { headers: { "x-real-ip": "203.0.113.9", "x-forwarded-for": "1.1.1.1" } }))).toBe("203.0.113.9");
    expect(clientIp(req("/", { headers: { "x-forwarded-for": "198.51.100.7, 10.0.0.1" } }))).toBe("198.51.100.7");
    expect(clientIp(req("/"))).toBe("");
  });
});

describe("proxy route", () => {
  it("TC-PRX-01 forwards with bearer, internal key and client IP", async () => {
    await GET(req("/api/orders?limit=20", { headers: { cookie: "hl_at=at-1", "x-real-ip": "203.0.113.9" } }));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/orders?limit=20");
    const h = new Headers(init.headers);
    expect(h.get("authorization")).toBe("Bearer at-1");
    expect(h.get("x-internal-key")).toBe("test-internal-key");
    expect(h.get("x-client-ip")).toBe("203.0.113.9");
    expect(init.redirect).toBe("manual");
  });

  it("TC-PRX-02 drops browser auth headers", async () => {
    await GET(
      req("/api/orders", {
        headers: {
          cookie: "hl_at=at-1",
          "x-internal-key": "attacker",
          "x-client-ip": "1.2.3.4",
          authorization: "Bearer forged",
          "x-real-ip": "203.0.113.9",
        },
      })
    );
    const h = new Headers(fetchMock.mock.calls[0][1].headers);
    expect(h.get("x-internal-key")).toBe("test-internal-key");
    expect(h.get("x-client-ip")).toBe("203.0.113.9");
    expect(h.get("authorization")).toBe("Bearer at-1");
  });

  it.each(["/api/internal/tick", "/api/health", "/api/metrics"])(
    "TC-PRX-03 returns 404 for %s",
    async (path) => {
      const res = await GET(req(path));
      expect(res.status).toBe(404);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it.each(["/api/orders/../internal/tick", "/api/orders/%2e%2e/internal/tick", "/api/orders//x", "/api/orders/a%2Fb"])(
    "TC-PRX-04 blocks %s",
    async (path) => {
      const res = await GET(req(path));
      expect([400, 404]).toContain(res.status);
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it("TC-PRX-05 enforces Origin on writes", async () => {
    const base = { method: "POST", body: "{}", headers: { cookie: "hl_at=at-1", "content-type": "application/json" } };
    const good = await POST(req("/api/orders", { ...base, headers: { ...base.headers, origin: SITE } }));
    expect(good.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const bad = await POST(req("/api/orders", { ...base, headers: { ...base.headers, origin: "https://evil.example" } }));
    const none = await POST(req("/api/orders", base));
    expect(bad.status).toBe(403);
    expect(none.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("TC-PRX-06 allows reads without Origin", async () => {
    const res = await GET(req("/api/orders"));
    expect(res.status).toBe(200);
  });

  it("TC-PRX-07 passes status, body and request id through", async () => {
    const body = { error: { code: "conflict", message: "x", request_id: "abc" } };
    fetchMock.mockResolvedValue(json(body, 409, { "x-request-id": "abc" }));
    const res = await PATCH(req("/api/orders/1", { method: "PATCH", body: "{}", headers: { origin: SITE } }));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual(body);
    expect(res.headers.get("x-request-id")).toBe("abc");
  });

  it("TC-PRX-08 streams binary bodies with their headers", async () => {
    const bytes = new Uint8Array(1024).fill(7);
    fetchMock.mockResolvedValue(
      new Response(bytes, {
        status: 200,
        headers: { "content-type": "application/pdf", "content-disposition": 'attachment; filename="i.pdf"' },
      })
    );
    const res = await GET(req("/api/orders/1/invoice", { headers: { cookie: "hl_at=at-1" } }));
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toContain("attachment");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes);
  });

  it("TC-PRX-09 maps timeout to 504 and outage to 502 without internal text", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("timeout", "TimeoutError"));
    const t = await GET(req("/api/orders"));
    expect(t.status).toBe(504);
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed: ECONNREFUSED backend.test"));
    const o = await GET(req("/api/orders"));
    expect(o.status).toBe(502);
    for (const res of [t, o]) {
      const text = JSON.stringify(await res.json());
      expect(text).not.toMatch(/ECONNREFUSED|backend\.test/);
      expect(text).toMatch(/request_id/);
    }
  });

  it("TC-PRX-10 sends no bearer without a cookie", async () => {
    await GET(req("/api/public/products"));
    expect(new Headers(fetchMock.mock.calls[0][1].headers).has("authorization")).toBe(false);
  });

  it("TC-PRX-11 does not follow backend redirects", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 302, headers: { location: "http://evil.example" } }));
    const res = await GET(req("/api/orders"));
    expect(res.status).toBe(502);
    expect(res.headers.get("location")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
