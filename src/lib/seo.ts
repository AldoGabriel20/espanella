/** Public site origin without a trailing slash. Set `NEXT_PUBLIC_SITE_URL` in production; local runs fall back to localhost. */
export const siteUrl = (): string => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

export const absoluteUrl = (path: string): string => `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
