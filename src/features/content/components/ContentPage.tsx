"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { Tabs } from "@/components/ui/tabs";
import { en } from "@/content/en";
import { BannerList } from "./BannerList";
import { StoreForm } from "./StoreForm";

type Tab = "banners" | "store";
const t = en.content;

export function ContentPage() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const tab: Tab = sp.get("tab") === "store" ? "store" : "banners";

  const select = (next: Tab) => {
    const params = new URLSearchParams(sp.toString());
    params.set("tab", next);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="space-y-6">
      <PageHeader title={t.title} description={t.subtitle} />
      <Tabs<Tab>
        label={t.tabsLabel}
        idPrefix="content"
        value={tab}
        onChange={select}
        tabs={[
          { value: "banners", label: t.banners },
          { value: "store", label: t.store },
        ]}
      />
      <div role="tabpanel" aria-labelledby={`content-tab-${tab}`}>
        {tab === "banners" ? <BannerList /> : <StoreForm />}
      </div>
    </div>
  );
}
