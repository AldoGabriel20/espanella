"use client";

import { Button } from "@/components/ui/button";
import { id } from "@/content/id";

/** Last resort for an unexpected error. The data calls already turn failures into their own error state. */
export default function ShopSegmentError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="container flex flex-col items-center gap-4 py-20 text-center">
      <p className="text-lg">{id.shop.error}</p>
      <Button variant="outline" className="min-h-11" onClick={reset}>
        {id.shop.retry}
      </Button>
    </div>
  );
}
