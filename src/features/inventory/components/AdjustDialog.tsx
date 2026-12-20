"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { en } from "@/content/en";
import { asFailure, type ApiFailure } from "../api";
import { useAdjustItem } from "../hooks";
import { adjustBody, adjustDelta, adjustSchema, type AdjustValues, type Item } from "../schemas";
import { FailureNote, FormField, selectClass, touch } from "@/components/shared/form-fields";

type Props = {
  item: Item;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (message: string) => void;
  onCloseAutoFocus?: (e: Event) => void;
};

const t = en.adjust;

export function AdjustDialog({ item, open, onOpenChange, onDone, onCloseAutoFocus }: Props) {
  const [failure, setFailure] = React.useState<ApiFailure | null>(null);
  const adjust = useAdjustItem();

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<AdjustValues>({
    resolver: zodResolver(adjustSchema),
    defaultValues: { direction: "remove", quantity: "", reason: "adjustment", note: "" },
  });

  const [direction, quantity, reason] = watch(["direction", "quantity", "reason"]);
  const qtyOk = /^\d+$/.test(quantity.trim()) && Number(quantity) >= 1;
  const newStock = qtyOk ? item.stock_qty + adjustDelta({ direction, quantity }) : null;
  const negative = newStock !== null && newStock < 0;

  async function onSubmit(values: AdjustValues) {
    setFailure(null);
    try {
      await adjust.mutateAsync({ id: item.id, body: adjustBody(values) });
      onDone(t.done(item.name, adjustDelta(values)));
      onOpenChange(false);
    } catch (err) {
      setFailure(asFailure(err));
    }
  }

  const pending = adjust.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t.title(item.name)}</DialogTitle>
          <DialogDescription>{t.description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {failure && <FailureNote failure={failure} />}

          <fieldset className="space-y-1.5">
            <legend className="text-sm font-medium">{t.direction}</legend>
            <div className="flex gap-4">
              {(["add", "remove"] as const).map((d) => (
                <label key={d} className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
                  <input type="radio" value={d} disabled={pending} {...register("direction")} />
                  {d === "add" ? t.add : t.remove}
                </label>
              ))}
            </div>
          </fieldset>

          <FormField name="adjust-quantity" label={`${t.quantity} (${item.unit})`} error={errors.quantity?.message} required>
            <Input type="text" inputMode="numeric" autoComplete="off" disabled={pending} className={touch} {...register("quantity")} />
          </FormField>

          {newStock !== null && (
            <p role="status" className={negative ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
              {t.newStock(newStock, item.unit)}
              {negative && ` ${t.negative}`}
            </p>
          )}

          <FormField name="adjust-reason" label={t.reason} required>
            <select disabled={pending} className={selectClass} {...register("reason")}>
              {(["adjustment", "damaged", "return"] as const).map((r) => (
                <option key={r} value={r}>
                  {t.reasons[r]}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            name="adjust-note"
            label={t.note}
            error={errors.note?.message}
            hint={reason === "return" ? undefined : t.noteRequired}
            required={reason !== "return"}
            optional={reason === "return"}
          >
            <Textarea rows={3} disabled={pending} {...register("note")} />
          </FormField>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" className={touch} onClick={() => onOpenChange(false)} disabled={pending}>
              {en.common.cancel}
            </Button>
            <Button type="submit" className={touch} disabled={pending || negative}>
              {pending ? en.common.saving : t.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
