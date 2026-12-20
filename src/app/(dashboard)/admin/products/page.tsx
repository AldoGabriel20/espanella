import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductsPage } from "@/features/products/components/ProductsPage";
import { en } from "@/content/en";

export const metadata: Metadata = {
  title: en.products.metaTitle,
};

export default function AdminProductsPage() {
  return (
    <Suspense>
      <ProductsPage />
    </Suspense>
  );
}
