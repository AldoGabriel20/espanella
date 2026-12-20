import { MessageCircle } from "lucide-react";
import { id } from "@/content/id";
import { whatsappUrl } from "@/features/shop/whatsapp";

/** Floating chat button, bottom right. Hidden without a store number. Sits above the sticky buy bar on phones. */
export function WhatsAppButton({ number }: { number: string | null }) {
  const href = whatsappUrl(number);
  if (!href) return null;
  return (
    // A landmark, so axe's "all content in landmarks" rule passes for the fixed button.
    <aside>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={id.whatsapp.label}
        className="fixed bottom-24 right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-success text-primary-foreground shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 mb-[env(safe-area-inset-bottom)] lg:bottom-6 lg:right-6"
      >
        <MessageCircle className="h-7 w-7" aria-hidden />
      </a>
    </aside>
  );
}
