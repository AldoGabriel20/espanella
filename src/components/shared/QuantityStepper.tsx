"use client";

import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { id } from "@/content/id";
import { cn } from "@/lib/utils";

type Props = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  /** Largest allowed value. Null means 99. */
  max?: number | null;
  disabled?: boolean;
  className?: string;
};

const HARD_MAX = 99;

/** Minus, number, plus. 44 px targets. Changes are announced in a polite live region. */
export function QuantityStepper({ value, onChange, min = 1, max = null, disabled, className }: Props) {
  const top = Math.min(max ?? HARD_MAX, HARD_MAX);
  const clamp = (n: number) => Math.min(top, Math.max(min, Number.isFinite(n) ? Math.trunc(n) : min));
  const [text, setText] = React.useState(String(value));

  React.useEffect(() => setText(String(value)), [value]);

  const commit = (raw: string) => {
    const next = clamp(raw === "" ? min : Number(raw));
    setText(String(next));
    if (next !== value) onChange(next);
  };

  return (
    <div className={cn("inline-flex items-center gap-1", className)} role="group" aria-label={id.ui.qty}>
      <Button type="button" variant="outline" size="icon" className="h-11 w-11 rounded-full" aria-label={id.ui.qtyDecrease} disabled={disabled || value <= min} onClick={() => commit(String(value - 1))}>
        <Minus className="h-4 w-4" />
      </Button>
      <input
        type="text"
        inputMode="numeric"
        aria-label={id.ui.qty}
        className="h-11 w-14 rounded-md border border-input bg-background text-center text-base tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        value={text}
        disabled={disabled}
        onChange={(e) => setText(e.target.value.replace(/\D/g, "").slice(0, 3))}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && commit((e.target as HTMLInputElement).value)}
      />
      <Button type="button" variant="outline" size="icon" className="h-11 w-11 rounded-full" aria-label={id.ui.qtyIncrease} disabled={disabled || value >= top} onClick={() => commit(String(value + 1))}>
        <Plus className="h-4 w-4" />
      </Button>
      <span role="status" aria-live="polite" className="sr-only">
        {id.ui.qtyValue(value)}
      </span>
    </div>
  );
}
