"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function CancelOrder({ id }: { id: string }) {
  const router = useRouter();
  return (
    <Button
      type="button"
      variant="outline"
      onClick={async () => {
        const res = await fetch(`/api/orders/${id}/cancel`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: "Dibatalkan pembeli" }),
        });
        if (res.ok) router.refresh();
      }}
    >
      Batalkan
    </Button>
  );
}
