"use client";

import * as React from "react";

/**
 * Lets the Android Back button close an overlay (file 06 section 7). While
 * `open` is true there is one extra history entry. Back removes it and calls
 * `close`. Closing from the UI removes the entry again, unless the user has
 * already navigated somewhere else.
 */
export function useHistoryClose(open: boolean, close: () => void) {
  const closeRef = React.useRef(close);
  closeRef.current = close;

  React.useEffect(() => {
    if (!open) return;
    window.history.pushState({ hlOverlay: true }, "");
    let popped = false;
    const onPop = () => {
      popped = true;
      closeRef.current();
    };
    window.addEventListener("popstate", onPop, { once: true });
    return () => {
      window.removeEventListener("popstate", onPop);
      if (!popped && window.history.state?.hlOverlay) window.history.back();
    };
  }, [open]);
}
