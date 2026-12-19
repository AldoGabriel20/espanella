import { describe, it, expect } from "vitest";
import { ZodError } from "zod";
import { normalizeError, getErrorMessage } from "@/lib/utils/error";

function err(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

describe("normalizeError", () => {
  it("keeps 4xx messages verbatim", () => {
    const n = normalizeError(err(400, "name is required"));
    expect(n.status).toBe(400);
    expect(n.message).toBe("name is required");
  });

  it("hides 5xx internals behind a generic message", () => {
    const n = normalizeError(err(500, "pq: relation orders does not exist"));
    expect(n.status).toBe(500);
    expect(n.message).toBe("An unexpected error occurred");
  });

  it("treats bare Error as a 500 with a generic message", () => {
    const n = normalizeError(new Error("boom"));
    expect(n.status).toBe(500);
    expect(n.message).toBe("An unexpected error occurred");
  });

  it("keeps Zod issues as 422", () => {
    const n = normalizeError(new ZodError([]));
    expect(n.status).toBe(422);
    expect(n.message).toBe("Invalid data from server");
  });
});

describe("getErrorMessage", () => {
  it("returns the generic string for 500s", () => {
    expect(getErrorMessage(err(503, "connection reset"))).toBe(
      "An unexpected error occurred"
    );
  });
});
