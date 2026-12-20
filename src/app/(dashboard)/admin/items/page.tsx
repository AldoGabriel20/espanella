import type { Metadata } from "next";
import { Suspense } from "react";
import { ItemsPage } from "@/features/inventory/components/ItemsPage";
import { en } from "@/content/en";

export const metadata: Metadata = {
  title: en.items.metaTitle,
};

export default function AdminItemsPage() {
  return (
    <Suspense>
      <ItemsPage />
    </Suspense>
  );
}
