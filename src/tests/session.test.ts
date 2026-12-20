// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

let cookieJar: Record<string, string> = {};

vi.mock("next/headers", () => ({
  cookies: () => ({
    get: (name: string) => (name in cookieJar ? { name, value: cookieJar[name] } : undefined),
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT:${to}`);
  },
}));

import { getSession, requireAdmin } from "@/lib/auth/session";
import { ApiError, apiFetch } from "@/lib/api/client";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function me(role: string) {
  return json({ data: { id: "u1", email: "ayu@example.com", full_name: "Ayu", role } });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  cookieJar = { hl_at: "at-1" };
  vi.stubEnv("BACKEND_URL", "http://backend.test");
  vi.stubEnv("INTERNAL_KEY", "test-internal-key");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getSession", () => {
  it("TC-SES-01 unwraps data and maps the user", async () => {
    fetchMock.mockResolvedValue(me("super"));
    const user = await getSession();
    expect(user).toMatchObject({ id: "u1", name: "Ayu", email: "ayu@example.com", role: "super" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://backend.test/api/v1/auth/me");
    const h = new Headers(init.headers);
    expect(h.get("authorization")).toBe("Bearer at-1");
    expect(h.get("x-internal-key")).toBe("test-internal-key");
  });

  it("TC-SES-02 returns null without a cookie and makes no call", async () => {
    cookieJar = {};
    expect(await getSession()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns null when the backend says 401", async () => {
    fetchMock.mockResolvedValue(json({ error: { code: "unauthenticated", message: "x" } }, 401));
    expect(await getSession()).toBeNull();
  });
});

describe("requireAdmin", () => {
  it.each(["admin", "super"])("TC-SES-03 lets %s pass", async (role) => {
    fetchMock.mockResolvedValue(me(role));
    await expect(requireAdmin()).resolves.toMatchObject({ role });
  });

  it("TC-SES-03 sends a buyer to /dashboard", async () => {
    fetchMock.mockResolvedValue(me("buyer"));
    await expect(requireAdmin()).rejects.toThrow("NEXT_REDIRECT:/dashboard");
  });

  it("sends a signed-out visitor to /login", async () => {
    cookieJar = {};
    await expect(requireAdmin()).rejects.toThrow("NEXT_REDIRECT:/login");
  });
});

describe("apiFetch", () => {
  it("TC-SES-04 maps the error body and does not refresh or redirect", async () => {
    fetchMock.mockResolvedValue(
      json({ error: { code: "unauthenticated", message: "Sign in first.", request_id: "r1" } }, 401)
    );
    const err = await apiFetch("/orders").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 401, code: "unauthenticated", requestId: "r1", message: "Sign in first." });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns an empty object for 204", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await apiFetch("/auth/change-password", { method: "POST", body: {} })).toEqual({});
  });

  it("serialises the body as JSON", async () => {
    fetchMock.mockResolvedValue(json({ data: { ok: true } }));
    await apiFetch("/x", { method: "POST", body: { a: 1 } });
    expect(fetchMock.mock.calls[0][1].body).toBe('{"a":1}');
  });
});
