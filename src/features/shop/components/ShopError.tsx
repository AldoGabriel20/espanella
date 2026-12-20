import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

/** A calm error state with one way out. No stack trace. */
export function ShopError({ message, href, label }: { message: string; href: string; label: string }) {
  return (
    <div role="alert" className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-20 text-center">
      <AlertCircle className="h-10 w-10 text-muted-foreground" aria-hidden />
      <p className="text-lg">{message}</p>
      <Button asChild variant="outline" className="min-h-11">
        <Link href={href}>{label}</Link>
      </Button>
    </div>
  );
}
