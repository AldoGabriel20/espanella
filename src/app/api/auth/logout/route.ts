import { type NextRequest, NextResponse } from "next/server";
import { backendFetch } from "@/lib/api/backend";
import { badOrigin, sameOrigin } from "@/lib/api/proxy-guard";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  clearSessionCookies,
} from "@/lib/auth/session-refresh";

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return badOrigin();

  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  if (refreshToken) {
    // Best effort. A backend failure must not keep the user signed in here.
    await backendFetch("/auth/logout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
    }).catch(() => undefined);
  }

  const res = new NextResponse(null, { status: 204 });
  clearSessionCookies(res);
  return res;
}
