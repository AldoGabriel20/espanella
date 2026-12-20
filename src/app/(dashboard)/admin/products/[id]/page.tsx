import type { Metadata } from "next";
import { Suspense } from "react";
import { EditProductPage } from "@/features/products/components/EditProductPage";
import { en } from "@/content/en";

export const metadata: Metadata = {
  title: en.products.title,
};

export default async function AdminEditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense>
      <EditProductPage id={id} />
    </Suspense>
  );
}
