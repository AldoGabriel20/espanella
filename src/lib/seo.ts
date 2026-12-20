import type { Metadata } from "next";
import { APP_NAME } from "@/lib/utils/app-config";

const FALLBACK = "http://localhost:3000";

/**
 * Public site origin without a path or trailing slash. Set `NEXT_PUBLIC_SITE_URL` in production
 * (Next reads it at build time). A missing or invalid value gives localhost, never an empty string.
 */
export function siteUrl(): string {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL || FALLBACK).origin;
  } catch {
    return FALLBACK;
  }
}

export const absoluteUrl = (path: string): string => `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;

/**
 * Canonical link, Open Graph and Twitter card for a public page. Without `image` it uses the default card (`opengraph-image.tsx`).
 * Next only adds that file by itself to pages that set no `openGraph`, so it is named here.
 */
export function social(o: { title: string; description: string; path: string; image?: string }): Pick<Metadata, "alternates" | "openGraph" | "twitter"> {
  const url = absoluteUrl(o.path);
  const images = [o.image ?? absoluteUrl("/opengraph-image")];
  return {
    alternates: { canonical: url },
    openGraph: { title: o.title, description: o.description, url, siteName: APP_NAME, locale: "id_ID", type: "website", images },
    twitter: { card: "summary_large_image", title: o.title, description: o.description, images },
  };
}
