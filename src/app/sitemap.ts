import type { MetadataRoute } from "next";
import { listProducts } from "@/features/shop/api";
import { absoluteUrl } from "@/lib/seo";

export const revalidate = 60;

const PAGE = 100; // the API's largest page

/** Landing, shop and every published product (sold-out ones too). A failed page of products ends the list early; it never throws. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const urls = ["/", "/shop"];
  for (let offset = 0; ; offset += PAGE) {
    const res = await listProducts({ limit: PAGE, offset });
    if (!res) break;
    urls.push(...res.products.map((p) => `/shop/${encodeURIComponent(p.slug)}`));
    if (res.products.length === 0 || offset + PAGE >= res.total) break;
  }
  return urls.map((u) => ({ url: absoluteUrl(u) }));
}
