import Link from "next/link";
import { id } from "@/content/id";
import { getStore } from "@/features/shop/api";
import { profileUrl, safeHttpsUrl, whatsappUrl } from "@/features/shop/whatsapp";

/** Server component. Contact details come from the public store profile. Bank details never appear. */
export async function PublicFooter() {
  const store = await getStore();
  const name = store?.store_name || id.public.brand;
  const wa = whatsappUrl(store?.whatsapp);
  const email = store?.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(store.email) ? store.email : null;
  const phone = store?.phone?.replace(/[^\d+]/g, "") || null;
  const social = [
    { label: "Instagram", href: profileUrl("https://instagram.com/", store?.instagram) },
    { label: "TikTok", href: profileUrl("https://www.tiktok.com/@", store?.tiktok) },
    { label: "Shopee", href: safeHttpsUrl(store?.shopee) },
    { label: "Tokopedia", href: safeHttpsUrl(store?.tokopedia) },
  ].filter((s): s is { label: string; href: string } => !!s.href);
  const address = [store?.address, store?.city].filter(Boolean).join(", ");
  const t = id.footer;
  const link = "hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm";

  return (
    <footer className="mt-16 border-t bg-cream">
      <div className="container grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2">
          <p className="font-display text-2xl font-semibold">{name}</p>
          <p className="text-sm text-muted-foreground">{store?.tagline || t.defaultTagline}</p>
        </div>

        <nav aria-label={t.links}>
          <h2 className="mb-2 font-sans text-sm font-semibold">{t.links}</h2>
          <ul className="space-y-1 text-sm">
            <li><Link href="/shop" className={link}>{id.public.nav.shop}</Link></li>
            <li><Link href="/shop?type=hamper" className={link}>{id.public.nav.hampers}</Link></li>
            <li><Link href="/#about" className={link}>{id.public.nav.about}</Link></li>
          </ul>
        </nav>

        {(email || phone || wa || address) && (
          <div>
            <h2 className="mb-2 font-sans text-sm font-semibold">{t.contact}</h2>
            <ul className="space-y-1 text-sm">
              {email && <li><a href={`mailto:${email}`} className={link}>{email}</a></li>}
              {phone && <li><a href={`tel:${phone}`} className={link}>{store?.phone}</a></li>}
              {wa && <li><a href={wa} target="_blank" rel="noopener noreferrer" className={link}>WhatsApp</a></li>}
              {address && <li><span className="text-muted-foreground">{address}</span></li>}
            </ul>
          </div>
        )}

        {social.length > 0 && (
          <div>
            <h2 className="mb-2 font-sans text-sm font-semibold">{t.follow}</h2>
            <ul className="space-y-1 text-sm">
              {social.map((s) => (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className={link}>
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <p className="border-t py-4 text-center text-xs text-muted-foreground">{t.rights(new Date().getFullYear())}</p>
    </footer>
  );
}
