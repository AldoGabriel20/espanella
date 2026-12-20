import { type NextRequest, NextResponse } from "next/server";
import { backendFetch } from "@/lib/api/backend";
import { backendDown, badOrigin, errorResponse, relay, sameOrigin } from "@/lib/api/proxy-guard";
import { parseTokens, setSessionCookies } from "@/lib/auth/session-refresh";
import { loginSchema } from "@/features/auth/schemas";

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return badOrigin();

  const parsed = loginSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return errorResponse(400, "validation_failed", "One or more fields are invalid.");
  }

  let res: Response;
  try {
    res = await backendFetch("/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(parsed.data),
    });
  } catch (err) {
    return backendDown(err);
  }
  if (!res.ok) return relay(res);

  const body = await res.json().catch(() => null);
  const tokens = parseTokens(body);
  if (!tokens) return errorResponse(502, "unavailable", "The server sent an unexpected answer.");

  // Tokens go to cookies only. The browser gets the user.
  const out = NextResponse.json({ data: { user: body.data.user } });
  setSessionCookies(out, tokens);
  return out;
}
