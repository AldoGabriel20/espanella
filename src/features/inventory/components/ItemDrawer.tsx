"use client";

import * as React from "react";
import Link from "next/link";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { en } from "@/content/en";
import { formatIDR } from "@/lib/utils/currency";
import { formatDateTime } from "@/lib/utils/date";
import { cn } from "@/lib/utils";
import { asFailure } from "../api";
import { useItem, useItemMovements } from "../hooks";
import type { Item } from "../schemas";
import { ItemActions } from "./ItemActions";
import { RecipeEditor } from "./RecipeEditor";
import { FailureNote, touch } from "@/components/shared/form-fields";

const t = en.drawer;

type Props = {
  /** The open item id, or null when closed. */
  id: string | null;
  onClose: () => void;
  onResult: (message: string) => void;
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  );
}

function History({ id }: { id: string }) {
  const q = useItemMovements(id, 10);
  if (q.isLoading) return <Skeleton className="h-16 w-full" aria-busy="true" />;
  if (q.isError) return <p className="text-sm text-destructive">{t.historyError}</p>;
  const rows = q.data ?? [];
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{t.historyEmpty}</p>;
  return (
    <ul className="divide-y text-sm">
      {rows.map((m) => (
        <li key={m.id} className="space-y-0.5 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className={cn("inline-flex items-center gap-1 font-medium tabular-nums", m.delta > 0 ? "text-emerald-700" : "text-red-700")}>
              {m.delta > 0 ? <TrendingUp className="h-3.5 w-3.5" aria-hidden /> : <TrendingDown className="h-3.5 w-3.5" aria-hidden />}
              {m.delta > 0 ? "+" : ""}
              {m.delta}
              <span className="font-normal text-muted-foreground"> → {m.qty_after}</span>
            </span>
            <span className="capitalize text-muted-foreground">{m.reason.replace(/_/g, " ")}</span>
          </div>
          <p className="text-xs text-muted-foreground">
            {formatDateTime(m.created_at)}
            {m.created_by.name && ` · ${m.created_by.name}`}
            {m.ref?.label && ` · ${m.ref.label}`}
          </p>
          {m.note && <p className="text-xs">{m.note}</p>}
        </li>
      ))}
    </ul>
  );
}

function Details({ item, onResult, onClose }: { item: Item; onResult: (m: string) => void; onClose: () => void }) {
  const row = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{value}</dd>
    </div>
  );
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="capitalize">{item.kind}</Badge>
        {!item.is_active && <Badge variant="secondary">{en.items.inactive}</Badge>}
        {item.is_low && <Badge variant="brick">{en.items.low}</Badge>}
      </div>

      <ItemActions item={item} layout="buttons" onResult={onResult} onOpenDrawer={() => undefined} onRemoved={onClose} />

      <dl className="divide-y">
        {row(t.sku, item.sku ?? t.none)}
        {row(t.unit, item.unit)}
        {row(t.stock, item.stock_qty)}
        {row(t.threshold, item.low_stock_threshold ?? t.thresholdDefault)}
        {row(t.cost, formatIDR(item.unit_cost))}
      </dl>
      {item.description && (
        <Section title={t.description}>
          <p className="text-sm">{item.description}</p>
        </Section>
      )}

      {item.kind === "finished" && (
        <>
          <Section title={t.recipe}>
            <RecipeEditor item={item} onResult={onResult} />
          </Section>
          <Section title={t.usedIn}>
            {item.used_in.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.usedInEmpty}</p>
            ) : (
              <ul className="space-y-1 text-sm">
                {item.used_in.map((u) => (
                  <li key={u.product_id}>
                    {u.name} × {u.qty}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </>
      )}

      <Section title={t.locations}>
        {item.locations.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.noLocations}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {item.locations.map((l) => (
              <li key={`${l.rack_code}${l.row_no}`}>
                <Badge variant="cream">{`${l.rack_code}${l.row_no}`}</Badge>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={t.history}>
        <History id={item.id} />
        <Button asChild variant="link" size="sm" className="px-0">
          <Link href={`/admin/stock?item_id=${encodeURIComponent(item.id)}`}>{t.seeAll}</Link>
        </Button>
      </Section>
    </>
  );
}

export function ItemDrawer({ id, onClose, onResult }: Props) {
  const q = useItem(id);
  const item = q.data;

  return (
    <Sheet open={!!id} onOpenChange={(o) => !o && onClose()}>
      <SheetContent closeLabel={en.common.close} aria-busy={q.isLoading}>
        <div className="space-y-1 pr-10">
          <SheetTitle>{item?.name ?? t.title}</SheetTitle>
          <SheetDescription className="sr-only">{t.title}</SheetDescription>
        </div>

        {q.isLoading && (
          <div className="space-y-3" aria-hidden>
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}
        {q.isError && (
          <div className="space-y-3">
            <FailureNote failure={asFailure(q.error)} title={t.loadError} />
            <Button variant="outline" className={touch} onClick={() => q.refetch()}>
              {en.common.tryAgain}
            </Button>
          </div>
        )}
        {item && <Details item={item} onResult={onResult} onClose={onClose} />}
      </SheetContent>
    </Sheet>
  );
}
