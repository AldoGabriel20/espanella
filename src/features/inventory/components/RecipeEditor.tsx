"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { en } from "@/content/en";
import { asFailure, type ApiFailure } from "../api";
import { useRawItems, useReplaceRecipe } from "../hooks";
import {
  MAX_RECIPE_LINES,
  recipeBody,
  recipeErrors,
  type Item,
  type RecipeDraftLine,
} from "../schemas";
import { FailureNote, selectClass, touch } from "@/components/shared/form-fields";

const t = en.recipe;

type Props = { item: Item; onResult: (message: string) => void };

export function RecipeEditor({ item, onResult }: Props) {
  const [editing, setEditing] = React.useState(false);
  const [lines, setLines] = React.useState<RecipeDraftLine[]>([]);
  const [showErrors, setShowErrors] = React.useState(false);
  const [confirmEmpty, setConfirmEmpty] = React.useState(false);
  const [failure, setFailure] = React.useState<ApiFailure | null>(null);
  const raw = useRawItems(editing);
  const save = useReplaceRecipe();

  const options = raw.data?.data ?? [];
  const nameOf = (id: string) => options.find((o) => o.id === id)?.name ?? item.recipe.find((l) => l.raw_item_id === id)?.name ?? id;
  const unitOf = (id: string) => options.find((o) => o.id === id)?.unit ?? "";
  const errors = showErrors ? recipeErrors(lines) : {};

  function start() {
    setLines(item.recipe.map((l) => ({ raw_item_id: l.raw_item_id, qty: String(l.qty_per_unit) })));
    setShowErrors(false);
    setConfirmEmpty(false);
    setFailure(null);
    setEditing(true);
  }

  const change = (i: number, patch: Partial<RecipeDraftLine>) => {
    setConfirmEmpty(false);
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  };

  async function onSave() {
    setFailure(null);
    setShowErrors(true);
    if (Object.keys(recipeErrors(lines)).length > 0) return;
    if (lines.length === 0 && !confirmEmpty) {
      setConfirmEmpty(true);
      return;
    }
    try {
      await save.mutateAsync({ id: item.id, body: recipeBody(lines) });
      onResult(t.saved(item.name));
      setEditing(false);
    } catch (err) {
      setFailure(asFailure(err));
    }
  }

  if (!editing) {
    return (
      <div className="space-y-2">
        {item.recipe.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {en.drawer.recipeEmpty} {item.recipe_cost_warning && en.drawer.recipeWarning}
          </p>
        ) : (
          <ul className="space-y-1 text-sm">
            {item.recipe.map((l) => (
              <li key={l.raw_item_id}>
                {l.name ?? l.raw_item_id}: {l.qty_per_unit} {l.unit ?? ""}
              </li>
            ))}
          </ul>
        )}
        <Button variant="outline" size="sm" className={touch} onClick={start}>
          {t.edit}
        </Button>
      </div>
    );
  }

  const pending = save.isPending;
  const used = new Set(lines.map((l) => l.raw_item_id));
  const canAdd = lines.length < MAX_RECIPE_LINES && options.some((o) => !used.has(o.id));

  return (
    <div className="space-y-3">
      {failure && <FailureNote failure={failure} />}
      {raw.isError && <FailureNote failure={asFailure(raw.error)} />}
      {raw.isSuccess && options.length === 0 && <p className="text-sm text-muted-foreground">{t.noRaw}</p>}

      <ul className="space-y-3">
        {lines.map((l, i) => {
          const choices = options.filter((o) => o.id === l.raw_item_id || !used.has(o.id));
          const err = errors[i];
          return (
            <li key={i} className="space-y-1">
              <div className="flex items-start gap-2">
                <select
                  aria-label={`${t.rawItem} ${i + 1}`}
                  aria-invalid={err ? true : undefined}
                  className={selectClass}
                  value={l.raw_item_id}
                  disabled={pending}
                  onChange={(e) => change(i, { raw_item_id: e.target.value })}
                >
                  <option value="">{t.choose}</option>
                  {l.raw_item_id && !choices.some((c) => c.id === l.raw_item_id) && (
                    <option value={l.raw_item_id}>{nameOf(l.raw_item_id)}</option>
                  )}
                  {choices.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                <Input
                  aria-label={`${t.qtyPerUnit} ${i + 1}`}
                  aria-invalid={err ? true : undefined}
                  type="text"
                  inputMode="decimal"
                  className={`${touch} w-24 shrink-0`}
                  value={l.qty}
                  disabled={pending}
                  onChange={(e) => change(i, { qty: e.target.value })}
                />
                <span className="w-8 shrink-0 self-center text-xs text-muted-foreground">{unitOf(l.raw_item_id)}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 shrink-0 md:h-10 md:w-10"
                  aria-label={t.removeLine(nameOf(l.raw_item_id) || String(i + 1))}
                  disabled={pending}
                  onClick={() => { setConfirmEmpty(false); setLines((ls) => ls.filter((_, j) => j !== i)); }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              {err && <p className="text-xs text-destructive">{err}</p>}
            </li>
          );
        })}
      </ul>

      {lines.length >= MAX_RECIPE_LINES && <p className="text-xs text-muted-foreground">{t.max}</p>}

      <Button
        type="button"
        variant="outline"
        size="sm"
        className={touch}
        disabled={!canAdd || pending}
        onClick={() => setLines((ls) => [...ls, { raw_item_id: "", qty: "" }])}
      >
        {t.addLine}
      </Button>

      {confirmEmpty && (
        <p role="alert" className="text-sm text-destructive">
          {t.emptyConfirm}
        </p>
      )}

      <div className="flex gap-2">
        <Button type="button" className={touch} onClick={onSave} disabled={pending}>
          {pending ? en.common.saving : confirmEmpty ? t.confirmEmpty : t.save}
        </Button>
        <Button type="button" variant="outline" className={touch} onClick={() => setEditing(false)} disabled={pending}>
          {en.common.cancel}
        </Button>
      </div>
    </div>
  );
}
