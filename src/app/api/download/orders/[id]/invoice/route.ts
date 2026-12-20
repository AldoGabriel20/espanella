import { type NextRequest, NextResponse } from "next/server";
import { backendFetch } from "@/lib/api/backend";
import { ACCESS_TOKEN_COOKIE } from "@/lib/auth/session-refresh";

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const token = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  if (!token) return NextResponse.redirect(new URL("/login", request.url));
  const res = await backendFetch(`/orders/${id}/invoice`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) return new NextResponse("Invoice tidak tersedia.", { status: res.status });
  const body = await res.json();
  const url = body?.data?.download_url;
  if (!url) return new NextResponse("Invoice tidak tersedia.", { status: 404 });
  return NextResponse.redirect(url);
}
