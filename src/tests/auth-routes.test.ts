// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

const SITE = "https://shop.example";

const loginOk = {
  data: {
    access_token: "at-1",
    refresh_token: "rt-1",
    token_type: "Bearer",
    expires_in: 900,
    user: { id: "u1", email: "ayu@example.com", full_name: "Ayu", role: "buyer" },
  },
};

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

function post(path: string, body: unknown, headers: Record<string, string> = { origin: SITE }) {
  return new NextRequest(`${SITE}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const creds = { email: "ayu@example.com", password: "placeholder-pass-1234" };

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv("BACKEND_URL", "http://backend.test");
  vi.stubEnv("INTERNAL_KEY", "test-internal-key");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function login() {
  return (await import("@/app/api/auth/login/route")).POST;
}

describe("login route", () => {
  it("TC-LOG-01 sets cookies and returns the user without tokens", async () => {
    fetchMock.mockResolvedValue(json(loginOk));
    const res = await (await login())(post("/api/auth/login", creds));
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(JSON.parse(text).data.user.role).toBe("buyer");
    expect(text).not.toMatch(/at-1|rt-1/);
    expect(res.cookies.get("hl_at")?.value).toBe("at-1");
    expect(res.cookies.get("hl_rt")?.value).toBe("rt-1");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/auth/login");
    expect(JSON.parse(init.body)).toEqual(creds);
  });

  it("TC-LOG-02 passes a 401 through and sets no cookie", async () => {
    const err = { error: { code: "unauthenticated", message: "Email or password is not correct.", request_id: "r1" } };
    fetchMock.mockResolvedValue(json(err, 401));
    const res = await (await login())(post("/api/auth/login", { ...creds, password: "wrong-pass-123456" }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual(err);
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it("TC-LOG-03 passes 429 and Retry-After through", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "rate_limited" } }, 429, { "retry-after": "60" }));
    const res = await (await login())(post("/api/auth/login", creds));
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBe("60");
    expect(res.headers.get("set-cookie")).toBeNull();
  });

  it.each([
    ["empty object", "{}"],
    ["invalid json", "{nope"],
    ["email too long", JSON.stringify({ email: `${"a".repeat(250)}@example.com`, password: "x" })],
  ])("TC-LOG-04 rejects a bad body (%s)", async (_n, body) => {
    const res = await (await login())(post("/api/auth/login", body));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("validation_failed");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("TC-LOG-05 blocks a wrong or missing Origin", async () => {
    const run = await login();
    expect((await run(post("/api/auth/login", creds, { origin: "https://evil.example" }))).status).toBe(403);
    expect((await run(post("/api/auth/login", creds, {}))).status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    [502, new TypeError("fetch failed ECONNREFUSED")],
    [504, new DOMException("timeout", "TimeoutError")],
  ])("TC-LOG-06 maps a backend failure to %i", async (status, error) => {
    fetchMock.mockRejectedValue(error);
    const res = await (await login())(post("/api/auth/login", creds));
    expect(res.status).toBe(status);
    const text = JSON.stringify(await res.json());
    expect(text).not.toMatch(/ECONNREFUSED|backend\.test/);
    expect(text).toMatch(/request_id/);
  });

  it("answers 502 when a 200 body has no tokens", async () => {
    fetchMock.mockResolvedValue(json({ data: {} }));
    const res = await (await login())(post("/api/auth/login", creds));
    expect(res.status).toBe(502);
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});

describe("cookie flags", () => {
  async function flags(env: "production" | "development") {
    vi.stubEnv("NODE_ENV", env);
    vi.resetModules();
    fetchMock.mockResolvedValue(json(loginOk));
    const res = await (await login())(post("/api/auth/login", creds));
    return res.headers.getSetCookie();
  }

  it("TC-CKE-01 production uses __Host- and Secure", async () => {
    const cookies = await flags("production");
    const at = cookies.find((c) => c.startsWith("__Host-hl_at="))!;
    const rt = cookies.find((c) => c.startsWith("hl_rt="))!;
    for (const c of [at, rt]) {
      expect(c).toMatch(/HttpOnly/i);
      expect(c).toMatch(/Secure/i);
      expect(c).toMatch(/SameSite=lax/i);
      expect(c).toMatch(/Path=\//i);
      expect(c).not.toMatch(/Domain/i);
    }
    expect(cookies.some((c) => /lz_|exp=/.test(c))).toBe(false);
  });

  it("TC-CKE-02 development has no Secure flag", async () => {
    const cookies = await flags("development");
    const at = cookies.find((c) => c.startsWith("hl_at="))!;
    const rt = cookies.find((c) => c.startsWith("hl_rt="))!;
    for (const c of [at, rt]) {
      expect(c).toMatch(/HttpOnly/i);
      expect(c).toMatch(/SameSite=lax/i);
      expect(c).not.toMatch(/Secure/i);
    }
  });

  it("TC-CKE-03 sets the lifetimes", async () => {
    const cookies = await flags("development");
    expect(cookies.find((c) => c.startsWith("hl_at="))).toMatch(/Max-Age=870/i);
    expect(cookies.find((c) => c.startsWith("hl_rt="))).toMatch(/Max-Age=2592000/i);
  });
});

describe("logout route", () => {
  it("TC-CKE-04 clears cookies even when the backend call fails", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    const { POST } = await import("@/app/api/auth/logout/route");
    const res = await POST(post("/api/auth/logout", "", { origin: SITE, cookie: "hl_at=at-1; hl_rt=rt-1" }));
    expect(res.status).toBe(204);
    const set = res.headers.get("set-cookie") ?? "";
    expect(set).toMatch(/hl_at=;/);
    expect(set).toMatch(/hl_rt=;/);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/auth/logout");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer at-1");
    expect(JSON.parse(init.body)).toEqual({ refresh_token: "rt-1" });
  });

  it("makes no backend call without a refresh cookie", async () => {
    const { POST } = await import("@/app/api/auth/logout/route");
    const res = await POST(post("/api/auth/logout", "", { origin: SITE }));
    expect(res.status).toBe(204);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("blocks a cross-site logout", async () => {
    const { POST } = await import("@/app/api/auth/logout/route");
    const res = await POST(post("/api/auth/logout", "", { origin: "https://evil.example", cookie: "hl_rt=rt-1" }));
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("refresh route", () => {
  const run = async (cookie?: string) => {
    const { POST } = await import("@/app/api/auth/refresh/route");
    return POST(post("/api/auth/refresh", "", cookie ? { origin: SITE, cookie } : { origin: SITE }));
  };
  const refreshOk = { data: { access_token: "at-2", refresh_token: "rt-2", token_type: "Bearer", expires_in: 900 } };

  it("sets new cookies", async () => {
    fetchMock.mockResolvedValue(json(refreshOk));
    const res = await run("hl_rt=rt-1");
    expect(res.status).toBe(204);
    expect(res.cookies.get("hl_at")?.value).toBe("at-2");
    expect(res.cookies.get("hl_rt")?.value).toBe("rt-2");
  });

  it("answers 401 without a refresh cookie and makes no call", async () => {
    const res = await run();
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("clears cookies when the backend rejects the token", async () => {
    fetchMock.mockResolvedValue(json({}, 401));
    const res = await run("hl_rt=rt-1");
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toMatch(/hl_rt=;/);
  });

  it("keeps cookies and answers 503 when the backend is unavailable", async () => {
    fetchMock.mockResolvedValue(json({}, 503));
    const res = await run("hl_rt=rt-1");
    expect(res.status).toBe(503);
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});
