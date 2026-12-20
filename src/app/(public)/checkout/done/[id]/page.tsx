import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function CheckoutDone({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 py-16 text-center">
      <h1 className="font-display text-3xl">Pesanan diterima</h1>
      <p>Simpan nomor pesanan Anda. Ongkir dikonfirmasi kemudian.</p>
      <Button asChild pill>
        <Link href={`/account/orders/${id}`}>Lihat pesanan</Link>
      </Button>
    </div>
  );
}
