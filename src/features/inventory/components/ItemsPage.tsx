"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Boxes, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { en } from "@/content/en";
import { formatIDR } from "@/lib/utils/currency";
import { asFailure } from "../api";
import { useItemList } from "../hooks";
import type { Item } from "../schemas";
import { ItemActions } from "./ItemActions";
import { ItemDrawer } from "./ItemDrawer";
import { ItemFormDialog } from "./ItemFormDialog";
import { FailureNote, selectClass, touch } from "@/components/shared/form-fields";

const PAGE_SIZE = 20;
const t = en.items;

type Kind = "finished" | "raw";
type ActiveFilter = "true" | "false" | "all";

function StockCell({ item }: { item: Item }) {
  return (
    <div className="flex flex-wrap items-center gap-2 tabular-nums">
      <span className="font-medium">{item.stock_qty}</span>
      {item.is_low && (
        <Badge variant="brick" className="gap-1">
          <AlertTriangle className="h-3 w-3" aria-hidden />
          {t.low}
        </Badge>
      )}
    </div>
  );
}

const costOf = (item: Item) => (item.kind === "raw" ? formatIDR(item.unit_cost) : en.drawer.none);

export function ItemsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  const kind: Kind = sp.get("kind") === "raw" ? "raw" : "finished";
  const q = sp.get("q") ?? "";
  const active: ActiveFilter = sp.get("active") === "false" ? "false" : sp.get("active") === "all" ? "all" : "true";
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const itemId = sp.get("item");

  const setParams = React.useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(sp.toString());
      for (const [k, v] of Object.entries(changes)) {
        if (v === null) next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [sp, router, pathname]
  );

  // Search box: local text, written to the URL after 300 ms.
  const [search, setSearch] = React.useState(q);
  React.useEffect(() => {
    if (search === q) return;
    const timer = setTimeout(() => setParams({ q: search || null, page: null }), 300);
    return () => clearTimeout(timer);
  }, [search, q, setParams]);

  const [status, setStatus] = React.useState<string | null>(null);
  const [creating, setCreating] = React.useState(false);
  const createRef = React.useRef<HTMLButtonElement>(null);

  const list = useItemList({
    kind,
    q: q || undefined,
    active: active === "all" ? undefined : active === "true",
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  const rows = list.data?.data ?? [];
  const total = list.data?.meta.total ?? 0;
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);

  const openDrawer = (id: string) => setParams({ item: id });
  const actions = (item: Item) => (
    <ItemActions item={item} layout="menu" onResult={setStatus} onOpenDrawer={openDrawer} />
  );
  const nameButton = (item: Item) => (
    <button type="button" onClick={() => openDrawer(item.id)} className="min-h-11 text-left font-medium hover:underline md:min-h-0">
      {item.name}
    </button>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.title}
        description={t.subtitle}
        action={
          <Button ref={createRef} className={touch} onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" />
            {t.create}
          </Button>
        }
      />

      <div role="status" aria-live="polite">
        {status && (
          <p className="rounded-lg border border-forest/40 bg-forest-light/50 px-4 py-3 text-sm text-forest">{status}</p>
        )}
      </div>

      <Tabs<Kind>
        label={t.tabsLabel}
        idPrefix="items"
        value={kind}
        onChange={(v) => setParams({ kind: v === "finished" ? null : v, page: null })}
        tabs={[
          { value: "finished", label: t.finished },
          { value: "raw", label: t.raw },
        ]}
      />

      <div role="tabpanel" aria-labelledby={`items-tab-${kind}`} className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="items-search" className="sr-only">
              {t.search}
            </label>
            <Input
              id="items-search"
              type="search"
              placeholder={t.search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={touch}
            />
          </div>
          <div className="sm:w-44">
            <label htmlFor="items-active" className="sr-only">
              {t.activeFilter}
            </label>
            <select
              id="items-active"
              className={selectClass}
              value={active}
              onChange={(e) => setParams({ active: e.target.value === "true" ? null : e.target.value, page: null })}
            >
              <option value="true">{t.active}</option>
              <option value="false">{t.inactive}</option>
              <option value="all">{t.all}</option>
            </select>
          </div>
        </div>

        {list.isLoading && (
          <div className="space-y-2" aria-busy="true" data-testid="items-loading">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        )}

        {list.isError && (
          <div className="space-y-3">
            <FailureNote failure={asFailure(list.error)} title={t.errorTitle} />
            <Button variant="outline" className={touch} onClick={() => list.refetch()}>
              {en.common.tryAgain}
            </Button>
          </div>
        )}

        {list.isSuccess && rows.length === 0 && (
          <EmptyState
            icon={Boxes}
            title={t.emptyTitle}
            description={t.emptyText}
            action={
              <Button className={touch} onClick={() => setCreating(true)}>
                {t.create}
              </Button>
            }
          />
        )}

        {list.isSuccess && rows.length > 0 && (
          <>
            {/* md and up: table */}
            <div className="hidden rounded-lg border md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.columns.name}</TableHead>
                    <TableHead>{t.columns.stock}</TableHead>
                    <TableHead>{t.columns.unit}</TableHead>
                    <TableHead>{t.columns.cost}</TableHead>
                    <TableHead className="w-12">
                      <span className="sr-only">{t.columns.actions}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-2">
                          {nameButton(item)}
                          {!item.is_active && <Badge variant="secondary">{t.inactive}</Badge>}
                        </div>
                        {item.sku && <p className="text-xs text-muted-foreground">{item.sku}</p>}
                      </TableCell>
                      <TableCell>
                        <StockCell item={item} />
                      </TableCell>
                      <TableCell>{item.unit}</TableCell>
                      <TableCell className="tabular-nums">{costOf(item)}</TableCell>
                      <TableCell>{actions(item)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* under md: stacked cards */}
            <ul className="space-y-3 md:hidden">
              {rows.map((item) => (
                <li key={item.id} className="rounded-lg border p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      {nameButton(item)}
                      {item.sku && <p className="text-xs text-muted-foreground">{item.sku}</p>}
                      {!item.is_active && <Badge variant="secondary">{t.inactive}</Badge>}
                    </div>
                    {actions(item)}
                  </div>
                  <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                    <div>
                      <dt className="text-xs text-muted-foreground">{t.columns.stock}</dt>
                      <dd>
                        <StockCell item={item} />
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">{t.columns.unit}</dt>
                      <dd>{item.unit}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">{t.columns.cost}</dt>
                      <dd className="tabular-nums">{costOf(item)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>

            <nav aria-label={t.pagesLabel} className="flex items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">{t.paging(from, to, total)}</p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className={touch}
                  disabled={page <= 1}
                  onClick={() => setParams({ page: page - 1 <= 1 ? null : String(page - 1) })}
                >
                  {t.previous}
                </Button>
                <Button
                  variant="outline"
                  className={touch}
                  disabled={to >= total}
                  onClick={() => setParams({ page: String(page + 1) })}
                >
                  {t.next}
                </Button>
              </div>
            </nav>
          </>
        )}
      </div>

      {creating && (
        <ItemFormDialog
          open
          onOpenChange={(o) => !o && setCreating(false)}
          onDone={setStatus}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            createRef.current?.focus();
          }}
        />
      )}

      <ItemDrawer id={itemId} onClose={() => setParams({ item: null })} onResult={setStatus} />
    </div>
  );
}
