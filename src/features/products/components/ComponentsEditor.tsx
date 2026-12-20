"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { en } from "@/content/en";
import { selectClass, touch } from "@/components/shared/form-fields";
import { useFinishedItems } from "../hooks";

export type ComponentLine = { item_id: string; qty: string };

type Props = {
  type: "hamper" | "single";
  value: ComponentLine[];
  onChange: (lines: ComponentLine[]) => void;
  /** Names for items that are not in the picker, for example a deactivated item. */
  knownNames?: Record<string, string>;
  errors?: { item_id?: string; qty?: string }[];
  disabled?: boolean;
};

const t = en.components;

/** Components of a product: finished items only. ponytail: the picker lists the first 100 active finished items. */
export function ComponentsEditor({ type, value, onChange, knownNames = {}, errors = [], disabled }: Props) {
  const items = useFinishedItems();
  const options = items.data?.data ?? [];
  const used = new Set(value.map((l) => l.item_id));
  const single = type === "single";
  const canAdd = !single || value.length === 0;
  const nameOf = (id: string) => options.find((o) => o.id === id)?.name ?? knownNames[id] ?? id;

  const change = (i: number, patch: Partial<ComponentLine>) => onChange(value.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  return (
    <div className="space-y-3">
      {items.isSuccess && options.length === 0 && <p className="text-sm text-muted-foreground">{t.noItems}</p>}
      {single && <p className="text-xs text-muted-foreground">{t.singleFixed}</p>}

      <ul className="space-y-3">
        {value.map((line, i) => {
          const choices = options.filter((o) => o.id === line.item_id || !used.has(o.id));
          const err = errors[i] ?? {};
          return (
            <li key={i} className="space-y-1">
              <div className="flex items-start gap-2">
                <select
                  aria-label={`${t.item} ${i + 1}`}
                  aria-invalid={err.item_id ? true : undefined}
                  className={selectClass}
                  value={line.item_id}
                  disabled={disabled}
                  onChange={(e) => change(i, { item_id: e.target.value })}
                >
                  <option value="">{t.choose}</option>
                  {line.item_id && !choices.some((c) => c.id === line.item_id) && <option value={line.item_id}>{nameOf(line.item_id)}</option>}
                  {choices.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                <Input
                  aria-label={`${t.qty} ${i + 1}`}
                  aria-invalid={err.qty ? true : undefined}
                  type="text"
                  inputMode="numeric"
                  className={`${touch} w-20 shrink-0`}
                  value={single ? "1" : line.qty}
                  readOnly={single}
                  disabled={disabled}
                  onChange={(e) => change(i, { qty: e.target.value })}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 shrink-0 md:h-10 md:w-10"
                  aria-label={t.remove(nameOf(line.item_id) || String(i + 1))}
                  disabled={disabled}
                  onClick={() => onChange(value.filter((_, j) => j !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              {(err.item_id || err.qty) && <p className="text-xs text-destructive">{err.item_id ?? err.qty}</p>}
            </li>
          );
        })}
      </ul>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className={touch}
        disabled={disabled || !canAdd || (items.isSuccess && options.every((o) => used.has(o.id)))}
        onClick={() => onChange([...value, { item_id: "", qty: "1" }])}
      >
        {t.add}
      </Button>
    </div>
  );
}
