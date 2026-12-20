import { type NextRequest, NextResponse } from "next/server";
import { badOrigin, errorResponse, sameOrigin } from "@/lib/api/proxy-guard";
import {
  REFRESH_TOKEN_COOKIE,
  clearSessionCookies,
  refreshSession,
  setSessionCookies,
} from "@/lib/auth/session-refresh";

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return badOrigin();

  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  if (!refreshToken) return errorResponse(401, "unauthenticated", "Not signed in.");

  const result = await refreshSession(refreshToken);
  if (result === "unavailable") {
    return errorResponse(503, "unavailable", "The server is not available.");
  }
  if (result === "invalid") {
    const res = errorResponse(401, "unauthenticated", "Not signed in.");
    clearSessionCookies(res);
    return res;
  }

  const res = new NextResponse(null, { status: 204 });
  setSessionCookies(res, result.tokens);
  return res;
}
