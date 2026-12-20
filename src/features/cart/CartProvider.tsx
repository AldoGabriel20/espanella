"use client";

import * as React from "react";
import {
  STORAGE_KEY,
  addLine,
  cartCount,
  cartSubtotal,
  parseStored,
  removeLine,
  setQuantity,
  type AddResult,
  type CartLine,
} from "./cart";

type Ctx = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => AddResult;
  setQty: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  drawerOpen: boolean;
  /** `returnTo` is where focus goes when the drawer closes. Default: the focused element now. */
  openDrawer: (returnTo?: HTMLElement | null) => void;
  closeDrawer: () => void;
  /** Focus the element that opened the drawer. Radix has no trigger to return to for a drawer opened from code. */
  restoreFocus: () => void;
};

const CartContext = React.createContext<Ctx | null>(null);

export function useCart(): Ctx {
  const ctx = React.useContext(CartContext);
  if (!ctx) throw new Error("useCart needs a CartProvider");
  return ctx;
}

function readStorage(): CartLine[] {
  try {
    return parseStored(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return []; // storage blocked (private mode): the cart still works in memory
  }
}

/** Local cart in `localStorage` (T6.6 adds the server quote). It also holds the drawer state, so any page can open the drawer. */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = React.useState<CartLine[]>([]);
  const [hydrated, setHydrated] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const returnTo = React.useRef<HTMLElement | null>(null);
  const linesRef = React.useRef(lines);
  linesRef.current = lines;

  React.useEffect(() => {
    setLines(readStorage());
    setHydrated(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) setLines(readStorage());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  React.useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      /* storage blocked or full: keep going in memory */
    }
  }, [lines, hydrated]);

  const add = React.useCallback((line: Omit<CartLine, "quantity">, quantity = 1) => {
    const result = addLine(linesRef.current, line, quantity);
    linesRef.current = result.lines;
    setLines(result.lines);
    return result;
  }, []);

  const value = React.useMemo<Ctx>(
    () => ({
      lines,
      count: cartCount(lines),
      subtotal: cartSubtotal(lines),
      add,
      setQty: (id, q) => setLines((ls) => setQuantity(ls, id, q)),
      remove: (id) => setLines((ls) => removeLine(ls, id)),
      clear: () => setLines([]),
      drawerOpen,
      openDrawer: (el) => {
        returnTo.current = el ?? (document.activeElement as HTMLElement | null);
        setDrawerOpen(true);
      },
      closeDrawer: () => setDrawerOpen(false),
      restoreFocus: () => returnTo.current?.isConnected && returnTo.current.focus(),
    }),
    [lines, add, drawerOpen]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
