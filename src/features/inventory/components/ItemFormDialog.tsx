"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { en } from "@/content/en";
import { asFailure, type ApiFailure } from "../api";
import { useCreateItem, useUpdateItem } from "../hooks";
import {
  createBody,
  emptyItemForm,
  formFromItem,
  itemFormSchema,
  patchBody,
  type Item,
  type ItemFormValues,
} from "../schemas";
import { FailureNote, FormField, touch } from "@/components/shared/form-fields";

type Props = {
  /** Present means edit. Absent means create. */
  item?: Item;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (message: string) => void;
  onCloseAutoFocus?: (e: Event) => void;
};

const t = en.form;

export function ItemFormDialog({ item, open, onOpenChange, onDone, onCloseAutoFocus }: Props) {
  const editing = !!item;
  const [failure, setFailure] = React.useState<ApiFailure | null>(null);
  const create = useCreateItem();
  const update = useUpdateItem();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ItemFormValues>({
    resolver: zodResolver(itemFormSchema),
    defaultValues: item ? formFromItem(item) : emptyItemForm,
  });

  async function onSubmit(values: ItemFormValues) {
    setFailure(null);
    try {
      if (item) {
        const { patch, cleared } = patchBody(item, values);
        if (cleared.length > 0) {
          // The API cannot clear these yet. Say so instead of dropping the change quietly.
          for (const field of cleared) setError(field, { message: t.cannotClear });
          return;
        }
        if (Object.keys(patch).length > 0) await update.mutateAsync({ id: item.id, body: patch });
        onDone(en.items.updated(values.name));
      } else {
        await create.mutateAsync(createBody(values));
        onDone(en.items.created(values.name));
      }
      onOpenChange(false);
    } catch (err) {
      setFailure(asFailure(err));
    }
  }

  const pending = create.isPending || update.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? t.editTitle : t.createTitle}</DialogTitle>
          <DialogDescription className="sr-only">{editing ? t.editTitle : t.createTitle}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {failure && <FailureNote failure={failure} />}

          {editing ? (
            <div className="text-sm">
              <span className="font-medium">{t.kind}: </span>
              <span className="capitalize">{item.kind}</span>
              <p className="text-xs text-muted-foreground">{t.kindFixed}</p>
            </div>
          ) : (
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium">{t.kind}</legend>
              <div className="flex gap-4">
                {(["finished", "raw"] as const).map((k) => (
                  <label key={k} className="flex min-h-11 items-center gap-2 text-sm capitalize md:min-h-0">
                    <input type="radio" value={k} disabled={pending} {...register("kind")} />
                    {k}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <FormField name="item-name" label={t.name} error={errors.name?.message} required>
            <Input type="text" autoComplete="off" disabled={pending} className={touch} {...register("name")} />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="item-sku" label={t.sku} error={errors.sku?.message} optional>
              <Input type="text" autoComplete="off" disabled={pending} className={touch} {...register("sku")} />
            </FormField>
            <FormField name="item-unit" label={t.unit} error={errors.unit?.message} required>
              <Input type="text" autoComplete="off" disabled={pending} className={touch} {...register("unit")} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="item-threshold" label={t.threshold} error={errors.low_stock_threshold?.message} hint={t.thresholdHelp} optional>
              <Input type="text" inputMode="numeric" autoComplete="off" disabled={pending} className={touch} {...register("low_stock_threshold")} />
            </FormField>
            {!editing && (
              <FormField name="item-initial" label={t.initialStock} error={errors.initial_stock?.message} optional>
                <Input type="text" inputMode="numeric" autoComplete="off" disabled={pending} className={touch} {...register("initial_stock")} />
              </FormField>
            )}
          </div>

          <FormField name="item-description" label={t.description} error={errors.description?.message} optional>
            <Textarea rows={3} disabled={pending} {...register("description")} />
          </FormField>

          {editing && (
            <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
              <input type="checkbox" disabled={pending} {...register("is_active")} />
              {t.isActive}
            </label>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" className={touch} onClick={() => onOpenChange(false)} disabled={pending}>
              {en.common.cancel}
            </Button>
            <Button type="submit" className={touch} disabled={pending}>
              {pending ? en.common.saving : editing ? t.submitEdit : t.submitCreate}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
