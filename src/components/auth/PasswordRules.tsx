import { Check, Circle } from "lucide-react";
import { cn } from "@/lib/utils";
import { id } from "@/content/id";
import {
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
  passwordByteLength,
} from "@/features/auth/schemas";

/** Live checklist of the password rules (file 01 section 5.1). */
export function PasswordRules({ value }: { value: string }) {
  const rules = [
    { ok: value.length >= PASSWORD_MIN_LENGTH, text: id.auth.rules.minLength },
    { ok: passwordByteLength(value) <= PASSWORD_MAX_BYTES, text: id.auth.rules.maxBytes },
  ];
  return (
    <ul aria-label={id.auth.rules.title} aria-live="polite" className="space-y-1 text-xs">
      {rules.map((r) => (
        <li
          key={r.text}
          className={cn("flex items-center gap-2", r.ok ? "text-forest" : "text-muted-foreground")}
        >
          {r.ok ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Circle className="h-3.5 w-3.5" aria-hidden />}
          <span>{r.text}</span>
        </li>
      ))}
    </ul>
  );
}
