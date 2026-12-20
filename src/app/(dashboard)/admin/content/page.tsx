import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentPage } from "@/features/content/components/ContentPage";
import { en } from "@/content/en";

export const metadata: Metadata = {
  title: en.content.metaTitle,
};

export default function AdminContentPage() {
  return (
    <Suspense>
      <ContentPage />
    </Suspense>
  );
}
