import type { Metadata } from "next";
import { Suspense } from "react";
import { EditProductPage } from "@/features/products/components/EditProductPage";
import { en } from "@/content/en";

export const metadata: Metadata = {
  title: en.products.title,
};

export default function AdminEditProductPage({ params }: { params: { id: string } }) {
  return (
    <Suspense>
      <EditProductPage id={params.id} />
    </Suspense>
  );
}
