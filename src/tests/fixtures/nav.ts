import * as React from "react";

/** A tiny reactive stand-in for the Next router, so URL state changes re-render the page. */
export const nav = { url: "/admin/items", pathname: "/admin/items", pushed: [] as string[], listeners: new Set<() => void>() };

export function navigationMock() {
  return {
    usePathname: () => nav.pathname,
    useRouter: () => ({
      push: (u: string) => {
        nav.pushed.push(u);
      },
      replace: (u: string) => {
        nav.url = u;
        nav.listeners.forEach((l) => l());
      },
    }),
    useSearchParams: () => {
      const [, force] = React.useReducer((x: number) => x + 1, 0);
      React.useEffect(() => {
        nav.listeners.add(force as () => void);
        return () => {
          nav.listeners.delete(force as () => void);
        };
      }, []);
      return new URLSearchParams(nav.url.split("?")[1] ?? "");
    },
  };
}
