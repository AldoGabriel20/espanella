"use client";

import * as React from "react";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatMoney, parseMoney } from "../schemas";

type Props = Omit<InputProps, "value" | "onChange" | "type"> & {
  /** Digits only, for example "150000". Empty means no value. */
  value: string;
  onValueChange: (digits: string) => void;
};

/** Rupiah input: `Rp` prefix, thousands separators while typing, numeric keypad on phones. The value stays an integer string. */
export const MoneyInput = React.forwardRef<HTMLInputElement, Props>(({ value, onValueChange, className, ...props }, ref) => (
  <div className="relative">
    <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground">
      Rp
    </span>
    <Input
      ref={ref}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      className={cn("pl-10 tabular-nums", className)}
      value={formatMoney(value)}
      onChange={(e) => onValueChange(parseMoney(e.target.value))}
      {...props}
    />
  </div>
));
MoneyInput.displayName = "MoneyInput";
