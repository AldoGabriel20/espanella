import { id } from "@/content/id";

export default function ShopLoading() {
  return (
    <div className="container py-8 sm:py-12" role="status" aria-label={id.ui.loading}>
      <div className="mb-6 h-12 w-48 animate-pulse rounded-md bg-muted" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-6">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="aspect-square animate-pulse rounded-xl bg-muted" />
        ))}
      </div>
    </div>
  );
}
