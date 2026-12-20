import * as React from "react";
import { id as content } from "@/content/id";

type FieldProps = {
  /** Used as the input id. Must match the form field name. */
  name: string;
  label: string;
  error?: string;
  optional?: boolean;
  /** One input element. It receives the id and the aria attributes. */
  children: React.ReactElement;
};

export function Field({ name, label, error, optional, children }: FieldProps) {
  const errorId = `${name}-error`;
  return (
    <div className="space-y-2">
      <label htmlFor={name} className="text-sm font-medium text-foreground">
        {label}
        {optional && (
          <span className="ml-1 font-normal text-muted-foreground">{content.auth.optional}</span>
        )}
      </label>
      {React.cloneElement(children, {
        id: name,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? errorId : undefined,
      } as React.HTMLAttributes<HTMLElement>)}
      {error && (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
