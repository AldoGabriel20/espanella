"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FailureNote, FormField, touch } from "@/components/shared/form-fields";
import { en } from "@/content/en";
import { ApiFailure, asFailure } from "@/lib/api/admin-http";
import { UploadError, checkFile, uploadFile } from "@/lib/upload";
import { completeBannerImage, presignBannerImage } from "../api";
import { useCreateBanner, useUpdateBanner } from "../hooks";
import { bannerBody, bannerFormSchema, emptyBannerForm, formFromBanner, type Banner, type BannerFormValues } from "../schemas";

const t = en.banners;

type Props = {
  /** Present means edit. Absent means create. */
  banner?: Banner;
  onClose: () => void;
  onDone: (message: string) => void;
};

export function BannerDialog({ banner, onClose, onDone }: Props) {
  const editing = !!banner;
  const qc = useQueryClient();
  const create = useCreateBanner();
  const update = useUpdateBanner();
  const [failure, setFailure] = React.useState<ApiFailure | null>(null);
  const [imageError, setImageError] = React.useState<string | null>(null);
  const [percent, setPercent] = React.useState<number | null>(null);
  const [imageDone, setImageDone] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BannerFormValues>({
    resolver: zodResolver(bannerFormSchema),
    defaultValues: banner ? formFromBanner(banner) : emptyBannerForm,
  });

  async function onSubmit(values: BannerFormValues) {
    setFailure(null);
    try {
      const body = bannerBody(values);
      if (banner) await update.mutateAsync({ id: banner.id, body });
      else await create.mutateAsync(body);
      onDone(banner ? t.saved(values.title) : t.created(values.title));
      onClose();
    } catch (err) {
      setFailure(asFailure(err));
    }
  }

  async function uploadImage(file: File) {
    if (!banner) return;
    setImageError(null);
    setImageDone(false);
    const check = checkFile(file, { allowVideo: false });
    if (!check.ok) {
      setImageError(check.message);
      return;
    }
    setPercent(0);
    try {
      const p = await presignBannerImage(banner.id, { filename: file.name, mime_type: file.type, size_bytes: file.size });
      await uploadFile(p.upload_url, p.headers, file, setPercent);
      await completeBannerImage(banner.id);
      setImageDone(true);
    } catch (err) {
      setImageError(err instanceof UploadError || err instanceof ApiFailure ? err.message : en.common.genericError);
    } finally {
      setPercent(null);
      // The server clears the old image when an upload starts, so always refresh.
      qc.invalidateQueries({ queryKey: ["content"] });
    }
  }

  const pending = create.isPending || update.isPending;
  const uploading = percent !== null;

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? t.dialogEdit : t.dialogCreate}</DialogTitle>
          <DialogDescription className="sr-only">{editing ? t.dialogEdit : t.dialogCreate}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {failure && <FailureNote failure={failure} />}

          <FormField name="banner-title" label={t.title} error={errors.title?.message} required>
            <Input type="text" autoComplete="off" disabled={pending} className={touch} {...register("title")} />
          </FormField>
          <FormField name="banner-subtitle" label={t.subtitle} error={errors.subtitle?.message} optional>
            <Input type="text" autoComplete="off" disabled={pending} className={touch} {...register("subtitle")} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="banner-cta-label" label={t.ctaLabel} error={errors.cta_label?.message} optional>
              <Input type="text" autoComplete="off" disabled={pending} className={touch} {...register("cta_label")} />
            </FormField>
            <FormField name="banner-cta-url" label={t.ctaUrl} error={errors.cta_url?.message} hint={t.ctaHint} optional>
              <Input type="text" inputMode="url" autoComplete="off" disabled={pending} className={touch} {...register("cta_url")} />
            </FormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="banner-starts" label={t.startsAt} error={errors.starts_at?.message} optional>
              <Input type="datetime-local" disabled={pending} className={touch} {...register("starts_at")} />
            </FormField>
            <FormField name="banner-ends" label={t.endsAt} error={errors.ends_at?.message} optional>
              <Input type="datetime-local" disabled={pending} className={touch} {...register("ends_at")} />
            </FormField>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">{t.dateHint}</p>

          <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
            <input type="checkbox" disabled={pending} {...register("is_active")} />
            {t.isActive}
          </label>

          <fieldset className="space-y-2 rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">{t.imageTitle}</legend>
            {editing ? (
              <>
                <p className="text-xs text-muted-foreground">{t.imageGuidance}</p>
                <p className="text-xs text-muted-foreground">{t.imageWarning}</p>
                <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border px-3 text-sm focus-within:ring-2 focus-within:ring-ring md:min-h-10">
                  {t.imageChoose}
                  <input
                    type="file"
                    className="sr-only"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (file) void uploadImage(file);
                    }}
                  />
                </label>
                {uploading && (
                  <div role="progressbar" aria-label={t.imageTitle} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent ?? 0} className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-primary transition-all" style={{ width: `${percent}%` }} />
                  </div>
                )}
                {imageError && (
                  <p role="alert" className="text-sm text-destructive">
                    {imageError}
                  </p>
                )}
                {imageDone && (
                  <p role="status" className="text-sm text-forest">
                    {t.imageDone}
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t.imageSaveFirst}</p>
            )}
          </fieldset>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" className={touch} onClick={onClose} disabled={pending}>
              {en.common.cancel}
            </Button>
            <Button type="submit" className={touch} disabled={pending || uploading}>
              {pending ? en.common.saving : editing ? t.submitSave : t.submitCreate}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
