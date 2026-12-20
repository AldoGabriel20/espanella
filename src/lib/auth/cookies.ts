/**
 * Server-side cookie reads. Writes and clears happen on a NextResponse
 * (see session-refresh.ts), never here, because Next forbids cookie
 * writes during a Server Component render.
 */

import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE } from "@/lib/auth/session-refresh";

/** Read the stored access token. Returns null if absent. */
export async function getAccessToken(): Promise<string | null> {
  return (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value ?? null;
}

/** True when an access token cookie is present. */
export async function hasSession(): Promise<boolean> {
  return Boolean(await getAccessToken());
}
