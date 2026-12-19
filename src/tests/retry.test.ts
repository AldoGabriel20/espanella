import { describe, it, expect } from "vitest";
import { retryDelay, shouldRetryQuery } from "@/lib/query/retry";

function err(status: number) {
  return Object.assign(new Error("x"), { status });
}

describe("shouldRetryQuery", () => {
  it("retries 500 and 429 up to 2 failures", () => {
    expect(shouldRetryQuery(0, err(500))).toBe(true);
    expect(shouldRetryQuery(1, err(429))).toBe(true);
    expect(shouldRetryQuery(2, err(500))).toBe(false);
  });

  it("never retries other 4xx", () => {
    expect(shouldRetryQuery(0, err(400))).toBe(false);
    expect(shouldRetryQuery(0, err(401))).toBe(false);
    expect(shouldRetryQuery(0, err(409))).toBe(false);
    expect(shouldRetryQuery(0, err(422))).toBe(false);
  });

  it("retries network errors with no status", () => {
    expect(shouldRetryQuery(0, new Error("fetch failed"))).toBe(true);
  });
});

describe("retryDelay", () => {
  it("backs off, longer for 429", () => {
    expect(retryDelay(0, err(500))).toBe(1000);
    expect(retryDelay(0, err(429))).toBe(1500);
    expect(retryDelay(10, err(500))).toBe(30_000);
  });
});
