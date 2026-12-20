"use client";

import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { FailureNote, touch } from "@/components/shared/form-fields";
import { en } from "@/content/en";
import { asFailure } from "@/lib/api/admin-http";
import { useProduct } from "../hooks";
import { ProductForm } from "./ProductForm";

export function EditProductPage({ id }: { id: string }) {
  const q = useProduct(id);
  const created = useSearchParams().get("created") === "1";

  return (
    <div className="space-y-6">
      <PageHeader title={q.data?.name ?? en.products.title} backHref="/admin/products" />
      {q.isLoading && (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-10 w-1/2" />
          <Skeleton className="h-64 w-full" />
        </div>
      )}
      {q.isError && (
        <div className="space-y-3">
          <FailureNote failure={asFailure(q.error)} title={en.products.loadError} />
          <Button variant="outline" className={touch} onClick={() => q.refetch()}>
            {en.common.tryAgain}
          </Button>
        </div>
      )}
      {q.data && <ProductForm key={q.data.id} product={q.data} created={created} />}
    </div>
  );
}
