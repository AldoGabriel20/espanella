import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Tag, isTagName } from "@/components/shared/Tag";
import { id } from "@/content/id";
import { getProduct, getStore, listProducts } from "@/features/shop/api";
import { Accordion } from "@/features/shop/components/Accordion";
import { BuyBox } from "@/features/shop/components/BuyBox";
import { JsonLd } from "@/features/shop/components/JsonLd";
import { ProductGallery } from "@/features/shop/components/ProductGallery";
import { ProductRow } from "@/features/shop/components/ProductRow";
import { ShareButton } from "@/features/shop/components/ShareButton";
import { ShopError } from "@/features/shop/components/ShopError";
import { social } from "@/lib/seo";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const res = await getProduct(slug); // the page asks for the same URL, so Next shares the answer
  if (res.status !== "ok") return { title: id.pdp.notFoundTitle, robots: { index: false } };
  const p = res.product;
  const description = p.short_description || p.description || id.pdp.metaFallback;
  return {
    title: p.name,
    description,
    ...social({ title: p.name, description, path: `/shop/${encodeURIComponent(p.slug)}`, image: p.primary_image?.url ?? p.images[0]?.url }),
  };
}

// Pages are built on the first visit, so a backend outage never fails the build.
export const generateStaticParams = () => [];

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [res, store] = await Promise.all([getProduct(slug), getStore()]);
  if (res.status === "notfound") notFound();
  if (res.status === "error") return <ShopError message={id.pdp.error} href="/shop" label={id.pdp.back} />;
  const p = res.product;

  // A failed call just hides the row.
  const related = ((await listProducts({ type: p.type, limit: 5 }))?.products ?? []).filter((x) => x.id !== p.id).slice(0, 4);

  return (
    <>
      <JsonLd product={p} />
      <div className="container pb-28 pt-6 sm:pt-10 lg:pb-12">
        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <ProductGallery name={p.name} type={p.type} images={p.images} videos={p.videos} />
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{id.shop.types[p.type]}</span>
              {p.tags.filter(isTagName).map((t) => (
                <Tag key={t} name={t} />
              ))}
            </div>
            <h1 className="font-display text-3xl font-medium leading-tight sm:text-4xl">{p.name}</h1>
            {p.short_description && <p className="text-muted-foreground">{p.short_description}</p>}
            <BuyBox product={p} whatsapp={store?.whatsapp ?? null} />
            {p.description && <p className="whitespace-pre-line">{p.description}</p>}
            <div>
              {p.components.length > 0 && (
                <Accordion title={id.pdp.contents}>
                  <ul className="space-y-1">
                    {p.components.map((c) => (
                      <li key={c.name}>
                        {c.name} × {c.qty}
                      </li>
                    ))}
                  </ul>
                </Accordion>
              )}
              <Accordion title={id.pdp.delivery}>{id.pdp.deliveryText}</Accordion>
              <Accordion title={id.pdp.care}>{id.pdp.careText}</Accordion>
            </div>
            <ShareButton title={p.name} />
          </div>
        </div>
      </div>
      <ProductRow title={id.pdp.related} href={`/shop?type=${p.type}`} products={related} />
    </>
  );
}
