"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { en } from "@/content/en";
import { asFailure, type ApiFailure } from "../api";
import { useDeleteItem, useUpdateItem } from "../hooks";
import type { Item } from "../schemas";
import { FailureNote, touch } from "@/components/shared/form-fields";

type Props = {
  item: Item;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** `removed` is true when the item is gone, so a drawer for it must close. */
  onDone: (message: string, removed: boolean) => void;
  onCloseAutoFocus?: (e: Event) => void;
};

const t = en.delete;

export function DeleteDialog({ item, open, onOpenChange, onDone, onCloseAutoFocus }: Props) {
  const [failure, setFailure] = React.useState<ApiFailure | null>(null);
  const del = useDeleteItem();
  const update = useUpdateItem();
  const pending = del.isPending || update.isPending;

  async function confirm() {
    setFailure(null);
    try {
      await del.mutateAsync(item.id);
      onDone(en.items.deleted(item.name), true);
      onOpenChange(false);
    } catch (err) {
      setFailure(asFailure(err));
    }
  }

  async function deactivate() {
    setFailure(null);
    try {
      await update.mutateAsync({ id: item.id, body: { is_active: false } });
      onDone(en.items.deactivated(item.name), false);
      onOpenChange(false);
    } catch (err) {
      setFailure(asFailure(err));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
        <DialogHeader>
          <DialogTitle>{t.title(item.name)}</DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>
        {failure && <FailureNote failure={failure} />}
        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" className={touch} onClick={() => onOpenChange(false)} disabled={pending}>
            {en.common.cancel}
          </Button>
          {failure?.status === 409 && item.is_active && (
            <Button type="button" variant="secondary" className={touch} onClick={deactivate} disabled={pending}>
              {t.deactivate}
            </Button>
          )}
          <Button type="button" variant="destructive" className={touch} onClick={confirm} disabled={pending}>
            {pending ? en.common.saving : t.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
