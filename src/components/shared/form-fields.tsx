import * as React from "react";
import { cn } from "@/lib/utils";
import { en } from "@/content/en";
import type { ApiFailure } from "@/lib/api/admin-http";

/** 44 px controls on phones, normal height from md (file 06 section 4). */
export const touch = "h-11 md:h-10";

export const selectClass = cn(
  "flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
  touch
);

type FormFieldProps = {
  /** Used as the control id. Must be unique on the page. */
  name: string;
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  optional?: boolean;
  children: React.ReactElement;
};

/** Label, one control, hint and error. The control gets the id and the aria attributes. */
export function FormField({ name, label, error, hint, required, optional, children }: FormFieldProps) {
  const errorId = `${name}-error`;
  const hintId = `${name}-hint`;
  const described = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className="space-y-1.5">
      <label htmlFor={name} className="text-sm font-medium text-foreground">
        {label}
        {required && <span className="ml-1 font-normal text-muted-foreground">{en.common.required}</span>}
        {optional && <span className="ml-1 font-normal text-muted-foreground">{en.common.optional}</span>}
      </label>
      {React.cloneElement(children, {
        id: name,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": described,
      } as React.HTMLAttributes<HTMLElement>)}
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

/** A failed call: message, each short item, and the request ID for support (file 06 section 4). */
export function FailureNote({ failure, title }: { failure: ApiFailure; title?: string }) {
  const short = failure.code === "insufficient_stock" && failure.details.length > 0;
  return (
    <div role="alert" className="rounded-lg border border-destructive/50 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      <p>{title ?? failure.message}</p>
      {short && (
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {failure.details.map((d, i) => (
            <li key={d.field ?? i}>{d.message}</li>
          ))}
        </ul>
      )}
      {failure.requestId && (
        <p className="mt-2 text-xs opacity-80">
          {en.common.requestId}: <span className="font-mono">{failure.requestId}</span>
        </p>
      )}
    </div>
  );
}
