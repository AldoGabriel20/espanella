import { absoluteUrl } from "@/lib/seo";
import type { PublicDetail } from "../schemas";

export function productJsonLd(p: PublicDetail) {
  const image = p.primary_image?.url ?? p.images[0]?.url;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description || p.short_description || undefined,
    image: image ? [image] : undefined,
    offers: {
      "@type": "Offer",
      price: p.effective_price,
      priceCurrency: "IDR",
      availability: p.is_sold_out ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      url: absoluteUrl(`/shop/${encodeURIComponent(p.slug)}`),
    },
  };
}

/** `<` is escaped, so a name like `</script>` cannot close the tag. */
export function JsonLd({ product }: { product: PublicDetail }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd(product)).replace(/</g, "\\u003c") }} />;
}
