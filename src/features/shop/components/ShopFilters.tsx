import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { id } from "@/content/id";
import { cn } from "@/lib/utils";
import { SORTS, TAGS, TYPES, hasFilters, shopHref, type ShopParams } from "../params";
import { AutoSubmitForm } from "./AutoSubmitForm";

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background hover:bg-muted"
      )}
    >
      {children}
    </Link>
  );
}

/** Chips are links and search is a GET form, so the filters work without script. Chips scroll inside their row on phones. */
export function ShopFilters({ params }: { params: ShopParams }) {
  const s = id.shop;
  return (
    <section aria-label={s.filters} className="space-y-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        <div role="group" aria-label={s.type} className="flex shrink-0 gap-2">
          <Chip href={shopHref(params, { type: null })} active={!params.type}>
            {s.all}
          </Chip>
          {TYPES.map((t) => (
            <Chip key={t} href={shopHref(params, { type: t })} active={params.type === t}>
              {s.types[t]}
            </Chip>
          ))}
        </div>
        <div role="group" aria-label={s.tag} className="flex shrink-0 gap-2">
          <Chip href={shopHref(params, { tag: null })} active={!params.tag}>
            {s.all}
          </Chip>
          {TAGS.map((t) => (
            <Chip key={t} href={shopHref(params, { tag: t })} active={params.tag === t}>
              {id.ui.tags[t]}
            </Chip>
          ))}
        </div>
      </div>

      <AutoSubmitForm method="get" action="/shop" className="flex flex-wrap items-center gap-3">
        {params.type && <input type="hidden" name="type" value={params.type} />}
        {params.tag && <input type="hidden" name="tag" value={params.tag} />}
        <div className="flex min-w-0 flex-1 basis-60 gap-2">
          <label htmlFor="shop-q" className="sr-only">
            {s.search}
          </label>
          <input
            id="shop-q"
            type="search"
            name="q"
            maxLength={100}
            defaultValue={params.q}
            placeholder={s.searchPlaceholder}
            className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <Button type="submit" className="h-11">
            <Search className="mr-1 h-4 w-4" aria-hidden />
            {s.searchSubmit}
          </Button>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="available" value="1" defaultChecked={params.available} className="h-5 w-5 accent-[hsl(var(--primary))]" />
          {s.available}
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          {s.sort}
          <select name="sort" defaultValue={params.sort} className="h-11 rounded-md border border-input bg-background px-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {SORTS.map((o) => (
              <option key={o} value={o}>
                {s.sorts[o]}
              </option>
            ))}
          </select>
        </label>
        {hasFilters(params) && (
          <Link href="/shop" className="inline-flex min-h-11 items-center text-sm font-medium text-primary hover:underline">
            {s.clear}
          </Link>
        )}
      </AutoSubmitForm>
    </section>
  );
}
