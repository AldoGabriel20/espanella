import { en } from "@/content/en";

export type FailureDetail = { field?: string; message: string };

/** A failed call, mapped from the file 04 error body. Status 0 means the network failed. */
export class ApiFailure extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly details: FailureDetail[] = [],
    public readonly requestId?: string
  ) {
    super(message);
    this.name = "ApiFailure";
  }
}

export function generic(status: number): string {
  if (status === 0) return en.common.unreachable;
  if (status === 429) return en.common.rateLimited;
  return en.common.genericError;
}

/** Call the BFF and return the parsed JSON body (null for 204). Throws ApiFailure. */
export async function call(path: string, init: RequestInit = {}): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`/api/admin${path}`, {
      ...init,
      headers: init.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch {
    throw new ApiFailure(0, generic(0));
  }
  if (res.status === 204) return null;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const e = body?.error;
    // 5xx and 429 keep a generic message. The server message is safe for 4xx only.
    const message = res.status < 500 && res.status !== 429 && typeof e?.message === "string" ? e.message : generic(res.status);
    throw new ApiFailure(res.status, message, e?.code, Array.isArray(e?.details) ? e.details : [], e?.request_id);
  }
  return body;
}

export function query(params: Record<string, string | number | boolean | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
}

export const enc = encodeURIComponent;

export const send = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

/** Any thrown value as an ApiFailure, so the UI has one shape to show. */
export function asFailure(err: unknown): ApiFailure {
  return err instanceof ApiFailure ? err : new ApiFailure(500, en.common.genericError);
}
