"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Image as ImageIcon, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { FailureNote, touch } from "@/components/shared/form-fields";
import { en } from "@/content/en";
import { asFailure, type ApiFailure } from "@/lib/api/admin-http";
import { useDragSort, useOrderedList } from "@/lib/use-drag-sort";
import { reorderBanners } from "../api";
import { useBanners, useDeleteBanner, useToggleBanner } from "../hooks";
import { scheduleText, type Banner } from "../schemas";
import { useQueryClient } from "@tanstack/react-query";
import { BannerDialog } from "./BannerDialog";

const t = en.banners;

function DeleteDialog({ banner, onClose, onDone }: { banner: Banner; onClose: () => void; onDone: (m: string) => void }) {
  const del = useDeleteBanner();
  const [failure, setFailure] = React.useState<ApiFailure | null>(null);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t.deleteTitle(banner.title)}</DialogTitle>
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
                await del.mutateAsync(banner.id);
                onDone(t.deleted(banner.title));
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

export function BannerList() {
  const qc = useQueryClient();
  const q = useBanners();
  const toggle = useToggleBanner();
  const banners = React.useMemo(() => q.data ?? [], [q.data]);

  const [creating, setCreating] = React.useState(false);
  const [editing, setEditing] = React.useState<Banner | null>(null);
  const [deleting, setDeleting] = React.useState<Banner | null>(null);
  const [status, setStatus] = React.useState<string | null>(null);
  const [problem, setProblem] = React.useState<{ failure: ApiFailure; title: string } | null>(null);

  const { ordered, move, failed, last } = useOrderedList(banners, (ids) =>
    reorderBanners(ids).then(() => qc.invalidateQueries({ queryKey: ["content"] }))
  );
  const dragProps = useDragSort(move);

  async function setActive(b: Banner, on: boolean) {
    setProblem(null);
    setStatus(null);
    try {
      await toggle.mutateAsync({ banner: b, active: on });
    } catch (err) {
      setProblem({ failure: asFailure(err), title: t.changeFailed(b.title) });
    }
  }

  const movedTo = last ? ordered[last.to] : null;

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button className={touch} onClick={() => setCreating(true)}>
          <Plus className="h-4 w-4" />
          {t.create}
        </Button>
      </div>

      <div role="status" aria-live="polite" className="space-y-1 text-sm">
        {status && <p className="rounded-lg border border-forest/40 bg-forest-light/50 px-4 py-3 text-forest">{status}</p>}
        {movedTo && !failed && <p className="text-muted-foreground">{t.moved(movedTo.title, last!.to + 1, ordered.length)}</p>}
      </div>
      {problem && <FailureNote failure={problem.failure} title={`${problem.title} ${problem.failure.message}`} />}
      {failed != null && <FailureNote failure={asFailure(failed)} title={t.reorderFailed} />}

      {q.isLoading && (
        <div className="space-y-3" aria-busy="true" data-testid="banners-loading">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      )}

      {q.isError && (
        <div className="space-y-3">
          <FailureNote failure={asFailure(q.error)} title={t.errorTitle} />
          <Button variant="outline" className={touch} onClick={() => q.refetch()}>
            {en.common.tryAgain}
          </Button>
        </div>
      )}

      {q.isSuccess && banners.length === 0 && (
        <EmptyState
          icon={ImageIcon}
          title={t.emptyTitle}
          description={t.emptyText}
          action={
            <Button className={touch} onClick={() => setCreating(true)}>
              {t.create}
            </Button>
          }
        />
      )}

      {ordered.length > 0 && (
        <ul aria-label={t.listLabel} className="space-y-3">
          {ordered.map((b, i) => (
            <li key={b.id} {...dragProps(i)} data-banner-id={b.id} className="flex flex-col gap-3 rounded-lg border bg-card p-3 sm:flex-row sm:items-center">
              <div className="flex aspect-video w-full shrink-0 items-center justify-center overflow-hidden rounded-md bg-forest-light/60 p-2 text-center text-sm text-muted-foreground sm:w-48">
                {b.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- remote storage URL, size unknown
                  <img src={b.image_url} alt="" className="h-full w-full object-cover" draggable={false} />
                ) : (
                  <span className="font-medium text-foreground">{b.title}</span>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="truncate font-medium">{b.title}</h3>
                {b.subtitle && <p className="truncate text-sm text-muted-foreground">{b.subtitle}</p>}
                <p className="text-xs text-muted-foreground">{scheduleText(b)}</p>
                {!b.image_url && <p className="text-xs text-muted-foreground">{t.noImage}</p>}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <Switch aria-label={t.active(b.title)} checked={b.is_active} disabled={toggle.isPending && toggle.variables?.banner.id === b.id} onCheckedChange={(on) => setActive(b, on)} />
                <span className="mr-2 text-xs">{b.is_active ? t.activeLabel : t.inactive}</span>
                <Button type="button" variant="ghost" size="icon" className="h-11 w-11 md:h-9 md:w-9" aria-label={t.moveUp(b.title, i + 1, ordered.length)} disabled={i === 0} onClick={() => move(i, i - 1)}>
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-11 w-11 md:h-9 md:w-9" aria-label={t.moveDown(b.title, i + 1, ordered.length)} disabled={i === ordered.length - 1} onClick={() => move(i, i + 1)}>
                  <ArrowDown className="h-4 w-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-11 w-11 md:h-9 md:w-9" aria-label={t.editLabel(b.title)} onClick={() => setEditing(b)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-11 w-11 text-destructive md:h-9 md:w-9" aria-label={t.deleteLabel(b.title)} onClick={() => setDeleting(b)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {creating && <BannerDialog onClose={() => setCreating(false)} onDone={setStatus} />}
      {editing && <BannerDialog banner={editing} onClose={() => setEditing(null)} onDone={setStatus} />}
      {deleting && <DeleteDialog banner={deleting} onClose={() => setDeleting(null)} onDone={setStatus} />}
    </div>
  );
}
