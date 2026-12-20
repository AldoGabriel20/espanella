import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/page-header";
import { ProductForm } from "@/features/products/components/ProductForm";
import { en } from "@/content/en";

export const metadata: Metadata = {
  title: en.products.newTitle,
};

export default function NewProductPage() {
  return (
    <div className="space-y-6">
      <PageHeader title={en.products.newTitle} backHref="/admin/products" />
      <ProductForm />
    </div>
  );
}
