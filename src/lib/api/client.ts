/**
 * Backend API client for authenticated server-side requests.
 *
 * Used ONLY from Server Components and Route Handlers. Never import it from
 * client components.
 *
 * Token refresh is not done here. The middleware refreshes before render
 * (see lib/auth/session-refresh.ts), so a 401 here means the session is over.
 */

import { getAccessToken } from "@/lib/auth/cookies";
import { backendFetch } from "./backend";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: string,
    public readonly code?: string,
    public readonly requestId?: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type FetchOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
};

/**
 * Make an authenticated request to the Go backend.
 * Returns the `data` field of the success envelope (file 04 section 1.3).
 */
export async function apiFetch<T = unknown>(
  path: string,
  options: FetchOptions = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  const accessToken = await getAccessToken();
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);

  const res = await backendFetch(path, {
    ...options,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!res.ok) {
    let message = `Request failed: ${res.status}`;
    let code: string | undefined;
    let requestId: string | undefined;
    try {
      const { error } = await res.json();
      message = error?.message ?? message;
      code = error?.code;
      requestId = error?.request_id;
    } catch {
      // Response body may not be JSON
    }
    throw new ApiError(res.status, message, undefined, code, requestId);
  }

  if (res.status === 204) return {} as T;

  const body = await res.json();
  return (body?.data ?? body) as T;
}
