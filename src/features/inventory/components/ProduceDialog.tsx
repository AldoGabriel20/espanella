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
import { useProduceItem } from "../hooks";
import { produceBody, produceSchema, type Item, type ProduceResult, type ProduceValues } from "../schemas";
import { FailureNote, FormField, touch } from "@/components/shared/form-fields";

type Props = {
  item: Item;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (message: string) => void;
  /** Shown on a 422 so the admin can go and add a recipe. */
  onOpenRecipe: () => void;
  onCloseAutoFocus?: (e: Event) => void;
};

const t = en.produce;

export function ProduceDialog({ item, open, onOpenChange, onDone, onOpenRecipe, onCloseAutoFocus }: Props) {
  const [failure, setFailure] = React.useState<ApiFailure | null>(null);
  const [result, setResult] = React.useState<{ made: number; data: ProduceResult } | null>(null);
  const produce = useProduceItem();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProduceValues>({ resolver: zodResolver(produceSchema), defaultValues: { quantity: "", note: "" } });

  async function onSubmit(values: ProduceValues) {
    setFailure(null);
    try {
      const data = await produce.mutateAsync({ id: item.id, body: produceBody(values) });
      setResult({ made: Number(values.quantity), data });
    } catch (err) {
      setFailure(asFailure(err));
    }
  }

  function finish() {
    if (result) onDone(t.made(result.made, item.name, result.data.finished.stock_qty));
    onOpenChange(false);
  }

  const pending = produce.isPending;
  const noRecipe = failure?.status === 422;
  const short = failure?.code === "insufficient_stock";

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : result ? finish() : onOpenChange(false))}>
      <DialogContent onCloseAutoFocus={onCloseAutoFocus} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{result ? t.doneTitle : t.title(item.name)}</DialogTitle>
          <DialogDescription>{result ? t.made(result.made, item.name, result.data.finished.stock_qty) : t.description}</DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-4">
            <div>
              <h3 className="mb-1 text-sm font-medium">{t.consumedTitle}</h3>
              <ul className="space-y-1 text-sm">
                {result.data.consumed.map((c) => (
                  <li key={c.item_id}>
                    {c.name}: {c.qty}
                  </li>
                ))}
              </ul>
            </div>
            <DialogFooter>
              <Button type="button" className={touch} onClick={finish}>
                {t.done}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {failure && short && (
              <FailureNote failure={failure} title={failure.details.length === 1 ? t.shortOne : t.shortTitle} />
            )}
            {failure && noRecipe && (
              <div role="alert" className="space-y-2 rounded-lg border border-destructive/50 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                <p>{t.noRecipe}</p>
                <Button type="button" variant="outline" size="sm" onClick={() => { onOpenChange(false); onOpenRecipe(); }}>
                  {t.openRecipe}
                </Button>
              </div>
            )}
            {failure && !short && !noRecipe && <FailureNote failure={failure} />}

            <FormField name="produce-quantity" label={`${t.quantity} (${item.unit})`} error={errors.quantity?.message} required>
              <Input type="text" inputMode="numeric" autoComplete="off" disabled={pending} className={touch} {...register("quantity")} />
            </FormField>
            <FormField name="produce-note" label={t.note} optional>
              <Textarea rows={2} disabled={pending} {...register("note")} />
            </FormField>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" className={touch} onClick={() => onOpenChange(false)} disabled={pending}>
                {en.common.cancel}
              </Button>
              <Button type="submit" className={touch} disabled={pending}>
                {pending ? en.common.saving : t.submit}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
