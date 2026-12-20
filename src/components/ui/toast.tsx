"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { en } from "@/content/en";
import { cn } from "@/lib/utils";

export type ToastKind = "success" | "info" | "error";
export type ToastOptions = { kind: ToastKind; title: string; description?: string };
type ToastItem = ToastOptions & { id: number };
type Ctx = { show: (t: ToastOptions) => number; dismiss: (id: number) => void };

const MAX = 3;
const CLOSE_AFTER_MS = 5000;
const NOOP: Ctx = { show: () => 0, dismiss: () => {} };

const ToastContext = React.createContext<Ctx | null>(null);

export function useToast(): Ctx {
  const ctx = React.useContext(ToastContext);
  if (ctx) return ctx;
  // A missing provider is a coding mistake: loud in development, harmless in production.
  if (process.env.NODE_ENV !== "production") throw new Error("useToast needs a ToastProvider");
  return NOOP;
}

const KIND = {
  success: { icon: CheckCircle2, tone: "text-success" },
  info: { icon: Info, tone: "text-info" },
  error: { icon: AlertCircle, tone: "text-destructive" },
} as const;

function Toast({ toast, onClose }: { toast: ToastItem; onClose: (id: number) => void }) {
  const { icon: Icon, tone } = KIND[toast.kind];
  const error = toast.kind === "error";

  // Success and info close by themselves. An error stays until it is closed.
  React.useEffect(() => {
    if (error) return;
    const t = setTimeout(() => onClose(toast.id), CLOSE_AFTER_MS);
    return () => clearTimeout(t);
  }, [error, onClose, toast.id]);

  return (
    <div
      role={error ? "alert" : "status"}
      aria-live={error ? "assertive" : "polite"}
      className="pointer-events-auto flex items-start gap-3 rounded-lg border border-border bg-card p-4 text-card-foreground shadow-lg motion-safe:animate-in motion-safe:slide-in-from-bottom-2 motion-safe:fade-in-0"
    >
      <Icon className={cn("mt-0.5 h-5 w-5 shrink-0", tone)} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{toast.title}</p>
        {toast.description && <p className="mt-0.5 break-words text-sm text-muted-foreground">{toast.description}</p>}
      </div>
      <button
        type="button"
        onClick={() => onClose(toast.id)}
        aria-label={en.toast.close}
        className="-m-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-md opacity-70 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

/** `useToast().show(...)` from any admin screen. At most three show; the oldest go first. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);
  const next = React.useRef(1);

  const dismiss = React.useCallback((id: number) => setToasts((ts) => ts.filter((t) => t.id !== id)), []);
  const show = React.useCallback((t: ToastOptions) => {
    const id = next.current++;
    setToasts((ts) => [...ts, { ...t, id }].slice(-MAX));
    return id;
  }, []);
  const value = React.useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Above the phone tab bar (3.5rem) and the safe area. Centre on phones, right from md. */}
      <div
        role="region"
        aria-label={en.toast.region}
        className="pointer-events-none fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-1/2 z-50 flex w-[min(92vw,24rem)] -translate-x-1/2 flex-col gap-2 md:bottom-4 md:left-auto md:right-4 md:translate-x-0"
      >
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} onClose={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
