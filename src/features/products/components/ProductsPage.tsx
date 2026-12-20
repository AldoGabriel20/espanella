"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MoreHorizontal, PackageOpen, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { FailureNote, selectClass, touch } from "@/components/shared/form-fields";
import { en } from "@/content/en";
import { asFailure, type ApiFailure } from "@/lib/api/admin-http";
import { formatIDR } from "@/lib/utils/currency";
import { useDeleteProduct, useProductList, useTogglePublish } from "../hooks";
import type { Product } from "../schemas";

const PAGE_SIZE = 20;
const t = en.products;

function Price({ p }: { p: Product }) {
  return p.sale_price !== null ? (
    <span className="tabular-nums">
      <span className="font-medium">{formatIDR(p.sale_price)}</span>{" "}
      <s className="text-xs text-muted-foreground">{formatIDR(p.price)}</s>
    </span>
  ) : (
    <span className="tabular-nums">{formatIDR(p.price)}</span>
  );
}

function Sold({ p }: { p: Product }) {
  const pct = p.sales_quota ? Math.min(100, (p.sold_count / p.sales_quota) * 100) : null;
  return (
    <div className="space-y-1 text-sm">
      <span className="tabular-nums">{t.sold(p.sold_count, p.sales_quota)}</span>
      {pct !== null && (
        <div role="progressbar" aria-label={t.sold(p.sold_count, p.sales_quota)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

function Tags({ p }: { p: Product }) {
  return p.tags.length === 0 ? null : (
    <div className="flex flex-wrap gap-1">
      {p.tags.map((tag) => (
        <Badge key={tag} variant="outline">
          {t.tags[tag as keyof typeof t.tags] ?? tag}
        </Badge>
      ))}
    </div>
  );
}

function DeleteDialog({ product, onClose, onDone }: { product: Product; onClose: () => void; onDone: (m: string) => void }) {
  const del = useDeleteProduct();
  const [failure, setFailure] = React.useState<ApiFailure | null>(null);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.deleteTitle(product.name)}</DialogTitle>
          <DialogDescription>{t.deleteText}</DialogDescription>
        </DialogHeader>
        {failure && <FailureNote failure={failure} />}
        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" className={touch} onClick={onClose} disabled={del.isPending}>
            {en.common.cancel}
          </Button>
          <Button
            type="button"
            variant="destructive"
            className={touch}
            disabled={del.isPending}
            onClick={async () => {
              setFailure(null);
              try {
                await del.mutateAsync(product.id);
                onDone(t.deleteDone(product.name));
                onClose();
              } catch (err) {
                setFailure(asFailure(err));
              }
            }}
          >
            {del.isPending ? en.common.saving : en.common.delete}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ProductsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  const type = sp.get("type") === "hamper" || sp.get("type") === "single" ? (sp.get("type") as "hamper" | "single") : undefined;
  const published = sp.get("published") === "true" ? true : sp.get("published") === "false" ? false : undefined;
  const tag = sp.get("tag") ?? undefined;
  const q = sp.get("q") ?? "";
  const page = Math.max(1, Number(sp.get("page")) || 1);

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

  const [search, setSearch] = React.useState(q);
  React.useEffect(() => {
    if (search === q) return;
    const timer = setTimeout(() => setParams({ q: search || null, page: null }), 300);
    return () => clearTimeout(timer);
  }, [search, q, setParams]);

  const [status, setStatus] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<ApiFailure | null>(null);
  const [problemTitle, setProblemTitle] = React.useState<string | undefined>();
  const [deleting, setDeleting] = React.useState<Product | null>(null);

  const list = useProductList({ type, published, tag, q: q || undefined, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
  const toggle = useTogglePublish();
  const rows = list.data?.data ?? [];
  const total = list.data?.meta.total ?? 0;
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, total);
  const pendingId = toggle.isPending ? toggle.variables?.id : null;

  async function publish(p: Product, on: boolean) {
    setProblem(null);
    setStatus(null);
    try {
      await toggle.mutateAsync({ id: p.id, publish: on });
    } catch (err) {
      const f = asFailure(err);
      setProblem(f);
      setProblemTitle(`${t.publishFailed(p.name)} ${f.message}`);
    }
  }

  const publishSwitch = (p: Product) => (
    <Switch
      aria-label={t.publishedFor(p.name)}
      checked={p.is_published}
      disabled={pendingId === p.id}
      onCheckedChange={(on) => publish(p, on)}
    />
  );

  const actions = (p: Product) => (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="h-11 w-11 md:h-9 md:w-9" aria-label={en.items.actionsFor(p.name)}>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/admin/products/${encodeURIComponent(p.id)}`}>{en.common.edit}</Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setDeleting(p)} className="text-destructive focus:text-destructive">
          {en.common.delete}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const nameLink = (p: Product) => (
    <Link href={`/admin/products/${encodeURIComponent(p.id)}`} className="font-medium hover:underline">
      {p.name}
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.title}
        description={t.subtitle}
        action={
          <Button asChild className={touch}>
            <Link href="/admin/products/new">
              <Plus className="h-4 w-4" />
              {t.create}
            </Link>
          </Button>
        }
      />

      <div role="status" aria-live="polite">
        {status && <p className="rounded-lg border border-forest/40 bg-forest-light/50 px-4 py-3 text-sm text-forest">{status}</p>}
      </div>
      {problem && <FailureNote failure={problem} title={problemTitle} />}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-1">
          <label htmlFor="products-search" className="sr-only">
            {t.search}
          </label>
          <Input id="products-search" type="search" placeholder={t.search} value={search} onChange={(e) => setSearch(e.target.value)} className={touch} />
        </div>
        <div>
          <label htmlFor="products-type" className="sr-only">
            {t.type}
          </label>
          <select id="products-type" className={selectClass} value={type ?? ""} onChange={(e) => setParams({ type: e.target.value || null, page: null })}>
            <option value="">{t.type}: {t.all}</option>
            <option value="hamper">{t.hamper}</option>
            <option value="single">{t.single}</option>
          </select>
        </div>
        <div>
          <label htmlFor="products-published" className="sr-only">
            {t.published}
          </label>
          <select
            id="products-published"
            className={selectClass}
            value={published === undefined ? "" : String(published)}
            onChange={(e) => setParams({ published: e.target.value || null, page: null })}
          >
            <option value="">{t.published}: {t.all}</option>
            <option value="true">{t.yes}</option>
            <option value="false">{t.no}</option>
          </select>
        </div>
        <div>
          <label htmlFor="products-tag" className="sr-only">
            {t.tag}
          </label>
          <select id="products-tag" className={selectClass} value={tag ?? ""} onChange={(e) => setParams({ tag: e.target.value || null, page: null })}>
            <option value="">{t.tag}: {t.all}</option>
            <option value="featured">{t.tags.featured}</option>
            <option value="new">{t.tags.new}</option>
            <option value="sale">{t.tags.sale}</option>
          </select>
        </div>
      </div>

      {list.isLoading && (
        <div className="space-y-2" aria-busy="true" data-testid="products-loading">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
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
          icon={PackageOpen}
          title={t.emptyTitle}
          description={t.emptyText}
          action={
            <Button asChild className={touch}>
              <Link href="/admin/products/new">{t.create}</Link>
            </Button>
          }
        />
      )}

      {list.isSuccess && rows.length > 0 && (
        <>
          <div className="hidden rounded-lg border md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.columns.name}</TableHead>
                  <TableHead>{t.columns.type}</TableHead>
                  <TableHead>{t.columns.price}</TableHead>
                  <TableHead>{t.columns.tags}</TableHead>
                  <TableHead>{t.columns.sold}</TableHead>
                  <TableHead>{t.columns.published}</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">{t.columns.actions}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{nameLink(p)}</TableCell>
                    <TableCell>{p.type === "hamper" ? t.hamper : t.single}</TableCell>
                    <TableCell>
                      <Price p={p} />
                    </TableCell>
                    <TableCell>
                      <Tags p={p} />
                    </TableCell>
                    <TableCell>
                      <Sold p={p} />
                    </TableCell>
                    <TableCell>{publishSwitch(p)}</TableCell>
                    <TableCell>{actions(p)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="space-y-3 md:hidden">
            {rows.map((p) => (
              <li key={p.id} className="space-y-3 rounded-lg border p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    {nameLink(p)}
                    <p className="text-xs text-muted-foreground">{p.type === "hamper" ? t.hamper : t.single}</p>
                  </div>
                  {actions(p)}
                </div>
                <Price p={p} />
                <Tags p={p} />
                <Sold p={p} />
                <div className="flex items-center gap-2 text-sm">
                  {publishSwitch(p)}
                  <span>{p.is_published ? t.yes : t.no}</span>
                </div>
              </li>
            ))}
          </ul>

          <nav aria-label={t.pagesLabel} className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">{t.paging(from, to, total)}</p>
            <div className="flex gap-2">
              <Button variant="outline" className={touch} disabled={page <= 1} onClick={() => setParams({ page: page - 1 <= 1 ? null : String(page - 1) })}>
                {t.previous}
              </Button>
              <Button variant="outline" className={touch} disabled={to >= total} onClick={() => setParams({ page: String(page + 1) })}>
                {t.next}
              </Button>
            </div>
          </nav>
        </>
      )}

      {deleting && <DeleteDialog product={deleting} onClose={() => setDeleting(null)} onDone={setStatus} />}
    </div>
  );
}
