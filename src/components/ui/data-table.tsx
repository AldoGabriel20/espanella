import * as React from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { en } from "@/content/en";
import { cn } from "@/lib/utils";

export type Column<T> = {
  key: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  align?: "left" | "right" | "center";
  /** Right-aligned with tabular numbers. */
  numeric?: boolean;
  /** The card title in cards mode. */
  primary?: boolean;
};

type Props<T> = {
  /** The table's accessible name. */
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Row actions. Give each control a name that includes the row, e.g. "Edit Claret". */
  actions?: (row: T) => React.ReactNode;
  /** `cards` stacks rows as cards under `md` (default). `scroll` keeps the table and scrolls it inside its card. */
  mode?: "cards" | "scroll";
  loading?: boolean;
  error?: { message?: string; requestId?: string; onRetry?: () => void };
  empty?: { title?: string; description?: string; action?: React.ReactNode };
};

const alignClass = (c: Column<unknown>) => (c.numeric || c.align === "right" ? "text-right tabular-nums" : c.align === "center" ? "text-center" : "text-left");
// Long unbroken text wraps instead of stretching the layout. Cell content is always a React node, never HTML.
const WRAP = "[overflow-wrap:anywhere]";
const SKELETON_ROWS = 5;

export function DataTable<T>({ label, columns, rows, rowKey, actions, mode = "cards", loading, error, empty }: Props<T>) {
  const cardsMode = mode === "cards";

  if (error) {
    return (
      <div role="alert" className="rounded-lg border border-border bg-card p-8 text-center">
        <p className="font-medium">{error.message ?? en.table.error}</p>
        {error.requestId && (
          <p className="mt-1 text-xs text-muted-foreground">
            {en.table.requestId}: {error.requestId}
          </p>
        )}
        {error.onRetry && (
          <Button type="button" variant="outline" className="mt-4" onClick={error.onRetry}>
            {en.table.retry}
          </Button>
        )}
      </div>
    );
  }

  if (!loading && rows.length === 0) {
    return <EmptyState title={empty?.title ?? en.table.empty} description={empty?.description} action={empty?.action} />;
  }

  const table = (
    <table aria-busy={loading || undefined} className="w-full border-collapse text-sm">
      <caption className="sr-only">{label}</caption>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.key} scope="col" className={cn("sticky top-0 z-10 border-b border-border bg-card px-4 py-3 font-medium text-muted-foreground", alignClass(c as Column<unknown>))}>
              {c.header}
            </th>
          ))}
          {actions && (
            <th scope="col" className="sticky top-0 z-10 border-b border-border bg-card px-4 py-3">
              <span className="sr-only">{en.table.actions}</span>
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {loading
          ? Array.from({ length: SKELETON_ROWS }, (_, i) => (
              <tr key={i} className="border-b border-border last:border-0">
                {columns.map((c) => (
                  <td key={c.key} className="px-4 py-3">
                    <Skeleton className="h-4 w-full max-w-[12rem]" />
                  </td>
                ))}
                {actions && <td className="px-4 py-3" />}
              </tr>
            ))
          : rows.map((row) => (
              <tr key={rowKey(row)} className="border-b border-border last:border-0 hover:bg-muted/50">
                {columns.map((c) => (
                  <td key={c.key} className={cn("px-4 py-3 align-middle", WRAP, alignClass(c as Column<unknown>))}>
                    {c.cell(row)}
                  </td>
                ))}
                {actions && <td className="px-4 py-3 text-right">{actions(row)}</td>}
              </tr>
            ))}
      </tbody>
    </table>
  );

  const primary = columns.find((c) => c.primary) ?? columns[0];
  const others = columns.filter((c) => c !== primary);

  return (
    <div className="rounded-lg border border-border bg-card">
      {/* In cards mode this is the md-and-up view; in scroll mode it is the only view. */}
      <div
        data-view="table"
        role="region"
        aria-label={label}
        tabIndex={0}
        className={cn("overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", cardsMode && "hidden md:block")}
      >
        {table}
      </div>

      {cardsMode && (
        <ul data-view="cards" aria-label={label} aria-busy={loading || undefined} className="divide-y divide-border md:hidden">
          {loading
            ? Array.from({ length: 3 }, (_, i) => (
                <li key={i} className="space-y-2 p-4">
                  <Skeleton className="h-5 w-1/2" />
                  <Skeleton className="h-4 w-3/4" />
                </li>
              ))
            : rows.map((row) => (
                <li key={rowKey(row)} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className={cn("min-w-0 font-medium", WRAP)}>{primary.cell(row)}</div>
                    {actions && <div className="shrink-0">{actions(row)}</div>}
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                    {others.map((c) => (
                      <React.Fragment key={c.key}>
                        <dt className="text-muted-foreground">{c.header}</dt>
                        <dd className={cn("text-right", WRAP, c.numeric && "tabular-nums")}>{c.cell(row)}</dd>
                      </React.Fragment>
                    ))}
                  </dl>
                </li>
              ))}
        </ul>
      )}
    </div>
  );
}
