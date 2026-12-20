import { id } from "@/content/id";

export type ApiResult = {
  ok: boolean;
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any;
  requestId?: string;
};

/** POST JSON to the BFF. Never throws: a network failure is status 0. */
export async function postJson(path: string, body?: unknown): Promise<ApiResult> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = res.status === 204 ? null : await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data, requestId: data?.error?.request_id };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

/** Message for a failure the form has no special case for. */
export function failureMessage(r: ApiResult): string {
  return r.status === 429 ? id.auth.errors.rateLimited : id.auth.errors.generic;
}
