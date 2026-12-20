import { Gift, Heart, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { id } from "@/content/id";
import { profileUrl, safeHttpsUrl, whatsappUrl } from "../whatsapp";
import type { PublicStore } from "../schemas";

const TRUST_ICONS = [Heart, Gift, Truck];

export function TrustStrip() {
  return (
    <section aria-label={id.landing.trust.join(", ")} className="border-y bg-card">
      <ul className="container flex flex-col items-center justify-center gap-3 py-4 text-sm font-medium sm:flex-row sm:gap-10">
        {id.landing.trust.map((text, i) => {
          const Icon = TRUST_ICONS[i];
          return (
            <li key={text} className="flex items-center gap-2">
              <Icon className="h-4 w-4 text-primary" aria-hidden />
              {text}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function StoryBand({ about }: { about: string | null }) {
  return (
    <section id="about" aria-labelledby="story-title" className="my-6 scroll-mt-24 bg-cream py-16">
      <div className="container max-w-3xl space-y-4 text-center">
        <h2 id="story-title" className="font-display text-3xl font-medium sm:text-5xl">
          {id.landing.storyTitle}
        </h2>
        <p className="text-lg text-muted-foreground">{about?.trim() || id.landing.storyText}</p>
      </div>
    </section>
  );
}

export function HowItWorks() {
  return (
    <section aria-labelledby="how-title" className="container py-12">
      <h2 id="how-title" className="mb-8 text-center font-display text-3xl font-medium sm:text-4xl">
        {id.landing.howTitle}
      </h2>
      <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {id.landing.howSteps.map((s, i) => (
          <li key={s.title} className="space-y-2 rounded-xl border bg-card p-5">
            <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
              {i + 1}
            </span>
            <h3 className="font-sans text-lg font-semibold">{s.title}</h3>
            <p className="text-sm text-muted-foreground">{s.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Opens WhatsApp with a prefilled text until the custom hamper form exists (E7). Hidden without a number. */
export function CustomHamperCard({ whatsapp }: { whatsapp: string | null }) {
  const href = whatsappUrl(whatsapp, id.landing.customMessage);
  if (!href) return null;
  return (
    <section aria-labelledby="custom-title" className="container py-10">
      <div className="space-y-4 rounded-xl bg-primary p-8 text-center text-primary-foreground sm:p-12">
        <h2 id="custom-title" className="font-display text-3xl font-medium sm:text-4xl">
          {id.landing.customTitle}
        </h2>
        <p className="mx-auto max-w-xl">{id.landing.customText}</p>
        <Button asChild pill size="lg" variant="secondary">
          <a href={href} target="_blank" rel="noopener noreferrer">
            {id.landing.customCta}
          </a>
        </Button>
      </div>
    </section>
  );
}

export function ContactStrip({ store }: { store: PublicStore | null }) {
  const links = [
    { label: "Shopee", href: safeHttpsUrl(store?.shopee) },
    { label: "Tokopedia", href: safeHttpsUrl(store?.tokopedia) },
    { label: "Instagram", href: profileUrl("https://instagram.com/", store?.instagram) },
  ].filter((l): l is { label: string; href: string } => !!l.href);
  if (links.length === 0) return null;
  return (
    <section aria-labelledby="contact-title" className="container py-10 text-center">
      <h2 id="contact-title" className="mb-4 font-sans text-base font-semibold">
        {id.landing.contactTitle}
      </h2>
      <ul className="flex flex-wrap justify-center gap-3">
        {links.map((l) => (
          <li key={l.label}>
            <Button asChild variant="outline" pill size="md">
              <a href={l.href} target="_blank" rel="noopener noreferrer">
                {l.label}
              </a>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
