"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { en } from "@/content/en";

export type ConfirmOptions = { title: string; description?: string; confirmLabel?: string; destructive?: boolean };
type Open = ConfirmOptions & { resolve: (ok: boolean) => void };
type Confirm = (o: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = React.createContext<Confirm | null>(null);

/** `const confirm = useConfirm(); if (await confirm({...})) ...` Cancel, Escape and the overlay all answer false. */
export function useConfirm(): Confirm {
  const ctx = React.useContext(ConfirmContext);
  if (ctx) return ctx;
  if (process.env.NODE_ENV !== "production") throw new Error("useConfirm needs a ConfirmProvider");
  return async () => false;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState<Open | null>(null);
  const current = React.useRef<Open | null>(null);
  const returnTo = React.useRef<HTMLElement | null>(null);

  const finish = React.useCallback((ok: boolean) => {
    current.current?.resolve(ok);
    current.current = null;
    setOpen(null);
  }, []);

  const confirm = React.useCallback<Confirm>(
    (o) =>
      new Promise<boolean>((resolve) => {
        current.current?.resolve(false); // a second call answers the first with "no"; no promise is left hanging
        const next = { ...o, resolve };
        returnTo.current ??= document.activeElement as HTMLElement | null; // keep the first opener if a second call replaces the dialog
        current.current = next;
        setOpen(next);
      }),
    []
  );

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog open={open !== null} onOpenChange={(o) => !o && finish(false)}>
        {open && (
          <DialogContent
            // There is no Radix trigger for a dialog opened from code, so focus goes back by hand.
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              if (returnTo.current?.isConnected) returnTo.current.focus();
              returnTo.current = null;
            }}
          >
            <DialogHeader>
              <DialogTitle>{open.title}</DialogTitle>
              <DialogDescription className={open.description ? undefined : "sr-only"}>{open.description ?? open.title}</DialogDescription>
            </DialogHeader>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={() => finish(false)}>
                {en.confirm.cancel}
              </Button>
              <Button type="button" variant={open.destructive ? "destructive" : "default"} onClick={() => finish(true)}>
                {open.confirmLabel ?? en.confirm.confirm}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </ConfirmContext.Provider>
  );
}
