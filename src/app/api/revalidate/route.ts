import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { errorResponse, secretMatches } from "@/lib/api/proxy-guard";

const TAGS = ["catalog", "content"];

/** The backend calls this after a product or content change. The body is ignored. */
export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  // Fail closed: with no server secret nothing can match, not even an empty header.
  if (!secret) return errorResponse(503, "unavailable", "Revalidation is not configured.");
  if (!secretMatches(request.headers.get("x-revalidate-secret") ?? "", secret)) return errorResponse(401, "unauthorized", "Invalid secret.");
  TAGS.forEach((t) => revalidateTag(t));
  return NextResponse.json({ data: { revalidated: TAGS } }, { headers: { "Cache-Control": "no-store" } });
}

const notAllowed = () => {
  const res = errorResponse(405, "method_not_allowed", "Use POST.");
  res.headers.set("Allow", "POST");
  return res;
};
export { notAllowed as GET, notAllowed as PUT, notAllowed as PATCH, notAllowed as DELETE };
