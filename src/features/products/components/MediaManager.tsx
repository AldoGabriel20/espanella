"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Film, Star, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FailureNote, touch } from "@/components/shared/form-fields";
import { en } from "@/content/en";
import { ApiFailure, asFailure } from "@/lib/api/admin-http";
import { UploadError, checkFile, readImageSize, uploadFile } from "@/lib/upload";
import { useDragSort, useOrderedList } from "@/lib/use-drag-sort";
import { completeMedia, presignMedia, reorderMedia, updateMedia } from "../api";
import { useDeleteMedia, useUpdateMedia } from "../hooks";
import { MAX_MEDIA, type Media } from "../schemas";

const t = en.media;

type Upload = { key: number; name: string; percent: number; error?: string };

type Props = { productId: string; media: Media[] };

export function MediaManager({ productId, media }: Props) {
  const qc = useQueryClient();
  const refresh = React.useCallback(() => qc.invalidateQueries({ queryKey: ["products"] }), [qc]);

  const [uploads, setUploads] = React.useState<Upload[]>([]);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<string | null>(null);
  const [failure, setFailure] = React.useState<ApiFailure | null>(null);
  const [deleting, setDeleting] = React.useState<Media | null>(null);
  const [dragOver, setDragOver] = React.useState(false);
  const nextKey = React.useRef(0);

  // The API never sets a primary image, so the first ready image is made primary here.
  const mediaRef = React.useRef(media);
  mediaRef.current = media;
  const primaryRequested = React.useRef(false);

  const updateMediaRow = useUpdateMedia();
  const deleteMediaRow = useDeleteMedia();

  const { ordered, move, failed, last } = useOrderedList(media, (ids) => reorderMedia(productId, ids).then(refresh));
  const dragProps = useDragSort(move);

  const inFlight = uploads.filter((u) => !u.error).length;
  const used = media.length + inFlight;
  const full = used >= MAX_MEDIA;

  const patchUpload = (key: number, patch: Partial<Upload>) =>
    setUploads((us) => us.map((u) => (u.key === key ? { ...u, ...patch } : u)));

  async function uploadOne(file: File, kind: "image" | "video") {
    const key = nextKey.current++;
    setUploads((us) => [...us, { key, name: file.name, percent: 0 }]);
    try {
      const p = await presignMedia(productId, { filename: file.name, mime_type: file.type, size_bytes: file.size });
      await uploadFile(p.upload_url, p.headers, file, (percent) => patchUpload(key, { percent }));
      const size = kind === "image" ? await readImageSize(file) : null;
      await completeMedia(productId, { media_id: p.media_id, ...(size ?? {}) });
      if (kind === "image" && !primaryRequested.current && !mediaRef.current.some((m) => m.is_primary)) {
        primaryRequested.current = true;
        await updateMedia(productId, p.media_id, { is_primary: true }).catch(() => {
          primaryRequested.current = false;
        });
      }
      setUploads((us) => us.filter((u) => u.key !== key));
    } catch (err) {
      patchUpload(key, { error: t.uploadFailed(file.name, err instanceof UploadError ? err.message : asFailure(err).message) });
    } finally {
      refresh();
    }
  }

  async function handleFiles(files: File[]) {
    setNotice(null);
    setUploads((us) => us.filter((u) => !u.error)); // old upload errors go away with the next attempt
    let slots = MAX_MEDIA - used;
    let skipped = 0;
    const errors: Upload[] = [];
    const accepted: { file: File; kind: "image" | "video" }[] = [];
    for (const file of files) {
      const check = checkFile(file, { allowVideo: true });
      if (!check.ok) {
        errors.push({ key: nextKey.current++, name: file.name, percent: 0, error: t.uploadFailed(file.name, check.message) });
      } else if (slots <= 0) {
        skipped++;
      } else {
        slots--;
        accepted.push({ file, kind: check.kind });
      }
    }
    if (errors.length) setUploads((us) => [...us, ...errors]);
    if (skipped) setNotice(t.skipped(skipped));
    for (const a of accepted) await uploadOne(a.file, a.kind);
  }

  async function run(action: () => Promise<unknown>, done: string) {
    setFailure(null);
    setStatus(null);
    try {
      await action();
      setStatus(done);
    } catch (err) {
      setFailure(asFailure(err));
    }
  }

  const position = last ? t.moved(last.from + 1, last.to + 1, ordered.length) : null;

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">{t.guidance}</p>
      {media.length === 0 && uploads.length === 0 && <p className="text-sm text-muted-foreground">{t.noPhoto}</p>}

      <label
        className={`flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed px-4 py-6 text-center text-sm focus-within:ring-2 focus-within:ring-ring ${dragOver ? "border-primary bg-muted/50" : "border-border"} ${full ? "cursor-not-allowed opacity-60" : ""}`}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setDragOver(true);
          }
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          setDragOver(false);
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          if (!full) void handleFiles(Array.from(e.dataTransfer.files));
        }}
      >
        <span className="font-medium">{t.dropzone}</span>
        <span className="text-xs text-muted-foreground">{t.used(Math.min(used, MAX_MEDIA), MAX_MEDIA)}</span>
        <input
          type="file"
          multiple
          className="sr-only"
          accept="image/jpeg,image/png,image/webp,video/mp4"
          disabled={full}
          aria-label={t.dropzone}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) void handleFiles(files);
          }}
        />
      </label>

      <div role="status" aria-live="polite" className="text-sm">
        {notice && <p className="text-muted-foreground">{notice}</p>}
        {status && <p className="text-forest">{status}</p>}
        {position && !failed && <p className="text-muted-foreground">{position}</p>}
      </div>
      {failure && <FailureNote failure={failure} />}
      {failed != null && <FailureNote failure={asFailure(failed)} title={t.reorderFailed} />}

      {uploads.length > 0 && (
        <ul className="space-y-2">
          {uploads.map((u) => (
            <li key={u.key} className="space-y-1 text-sm">
              {u.error ? (
                <p role="alert" className="text-destructive">
                  {u.error}
                </p>
              ) : (
                <>
                  <p>{t.uploading(u.name)}</p>
                  <div
                    role="progressbar"
                    aria-label={t.uploading(u.name)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={u.percent}
                    className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                  >
                    <div className="h-full bg-primary transition-all" style={{ width: `${u.percent}%` }} />
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {ordered.length > 0 && (
        <ul aria-label={t.listLabel} className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {ordered.map((m, i) => {
            const n = i + 1;
            const ready = m.status === "ready";
            return (
              <li key={m.id} {...dragProps(i)} className="space-y-2 rounded-lg border bg-card p-3" data-media-id={m.id}>
                <div className="flex aspect-square items-center justify-center overflow-hidden rounded-md bg-muted text-sm text-muted-foreground">
                  {ready && m.media_type === "image" ? (
                    // eslint-disable-next-line @next/next/no-img-element -- remote storage URL, size unknown
                    <img src={m.url} alt={m.alt_text ?? ""} className="h-full w-full object-cover" draggable={false} />
                  ) : ready ? (
                    <span className="flex flex-col items-center gap-1">
                      <Film className="h-8 w-8" aria-hidden />
                      {t.video}
                    </span>
                  ) : (
                    <Badge variant={m.status === "failed" ? "destructive" : "secondary"}>{t.status[m.status]}</Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {m.is_primary && <Badge variant="forest">{t.primary}</Badge>}
                  {ready && <Badge variant="outline">{m.media_type === "image" ? t.image : t.video}</Badge>}
                </div>

                <Input
                  aria-label={t.alt(n)}
                  placeholder={t.altPlaceholder}
                  defaultValue={m.alt_text ?? ""}
                  key={`${m.id}-${m.alt_text ?? ""}`}
                  className={touch}
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (v !== (m.alt_text ?? "")) void run(() => updateMediaRow.mutateAsync({ id: productId, mediaId: m.id, body: { alt_text: v } }), t.altSaved);
                  }}
                />

                <div className="flex items-center gap-1">
                  {ready && m.media_type === "image" && !m.is_primary && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-11 w-11 md:h-9 md:w-9"
                      aria-label={t.setPrimary(String(n))}
                      onClick={() => run(() => updateMediaRow.mutateAsync({ id: productId, mediaId: m.id, body: { is_primary: true } }), t.primarySet)}
                    >
                      <Star className="h-4 w-4" />
                    </Button>
                  )}
                  <Button type="button" variant="ghost" size="icon" className="h-11 w-11 md:h-9 md:w-9" aria-label={t.moveUp(n, ordered.length)} disabled={i === 0} onClick={() => move(i, i - 1)}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="h-11 w-11 md:h-9 md:w-9" aria-label={t.moveDown(n, ordered.length)} disabled={i === ordered.length - 1} onClick={() => move(i, i + 1)}>
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="ml-auto h-11 w-11 text-destructive md:h-9 md:w-9" aria-label={t.deleteLabel(n)} onClick={() => setDeleting(m)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {deleting && (
        <Dialog open onOpenChange={(o) => !o && setDeleting(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t.deleteTitle}</DialogTitle>
              <DialogDescription>{t.deleteText}</DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" className={touch} onClick={() => setDeleting(null)}>
                {en.common.cancel}
              </Button>
              <Button
                type="button"
                variant="destructive"
                className={touch}
                disabled={deleteMediaRow.isPending}
                onClick={async () => {
                  const target = deleting;
                  setDeleting(null);
                  await run(() => deleteMediaRow.mutateAsync({ id: productId, mediaId: target.id }), t.deleted);
                }}
              >
                {en.common.delete}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
