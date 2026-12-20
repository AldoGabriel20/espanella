import type { Metadata } from "next";
import { BannerPlaceholder } from "@/components/shared/ImagePlaceholder";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { id } from "@/content/id";
import { social } from "@/lib/seo";
import { getBanners, getStore, listProducts } from "@/features/shop/api";
import { HeroSlider } from "@/features/shop/components/HeroSlider";
import { ProductRow } from "@/features/shop/components/ProductRow";
import { ContactStrip, CustomHamperCard, HowItWorks, StoryBand, TrustStrip } from "@/features/shop/components/Sections";

// Static page, refreshed within 60 seconds (and at once when the backend calls /api/revalidate).
export const revalidate = 60;

export const generateMetadata = (): Metadata => ({
  title: { absolute: id.landing.pageTitle },
  description: id.landing.metaDescription,
  ...social({ title: id.landing.pageTitle, description: id.landing.metaDescription, path: "/" }),
});

const row = async (tag: "featured" | "new" | "sale") => (await listProducts({ tag, limit: 8 }))?.products ?? [];

/** The landing page. Every call may fail. A failed call gives the empty version of its section, never an error page. */
export default async function LandingPage() {
  const [banners, store, featured, fresh, sale] = await Promise.all([getBanners(), getStore(), row("featured"), row("new"), row("sale")]);

  return (
    <>
      <h1 className="sr-only">{id.landing.pageTitle}</h1>
      {banners.length > 0 ? (
        <HeroSlider banners={banners} />
      ) : (
        <BannerPlaceholder>
          <Button asChild pill size="lg">
            <Link href="/shop">{id.landing.placeholderCta}</Link>
          </Button>
        </BannerPlaceholder>
      )}
      <TrustStrip />
      <ProductRow title={id.landing.rows.featured} href="/shop?tag=featured" products={featured} />
      <StoryBand about={store?.about ?? null} />
      <ProductRow title={id.landing.rows.new} href="/shop?tag=new" products={fresh} />
      <ProductRow title={id.landing.rows.sale} href="/shop?tag=sale" products={sale} />
      <HowItWorks />
      <CustomHamperCard whatsapp={store?.whatsapp ?? null} />
      <ContactStrip store={store} />
    </>
  );
}
