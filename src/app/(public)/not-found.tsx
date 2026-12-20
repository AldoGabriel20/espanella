import Link from "next/link";
import { Button } from "@/components/ui/button";
import { id } from "@/content/id";

export default function PublicNotFound() {
  return (
    <div className="container flex flex-col items-center gap-4 py-20 text-center">
      <h1 className="font-display text-4xl font-medium">{id.pdp.notFoundTitle}</h1>
      <Button asChild variant="outline" className="min-h-11">
        <Link href="/shop">{id.pdp.back}</Link>
      </Button>
    </div>
  );
}
