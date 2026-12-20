"use client";

import * as React from "react";

export type Theme = "light" | "dark" | "system";

const COOKIE = "hl_theme";
const ONE_YEAR = 60 * 60 * 24 * 365;

type Ctx = { theme: Theme; setTheme: (t: Theme) => void };
const ThemeContext = React.createContext<Ctx>({ theme: "system", setTheme: () => undefined });

export const useTheme = () => React.useContext(ThemeContext);

function readCookie(): Theme {
  const m = document.cookie.match(/(?:^|; )hl_theme=([^;]*)/);
  return m && (m[1] === "light" || m[1] === "dark") ? m[1] : "system";
}

/** Put the `dark` class and the browser color scheme in line with the chosen theme. */
function apply(theme: Theme) {
  const osDark = typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = theme === "dark" || (theme === "system" && osDark);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
}

/** Light, Dark or System. The cookie is written here and read by the inline script before paint. */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // The server render always says "system". The real value is read after mount, so the markup matches.
  const [theme, setThemeState] = React.useState<Theme>("system");

  React.useEffect(() => {
    setThemeState(readCookie());
  }, []);

  React.useEffect(() => {
    apply(theme);
    if (theme !== "system" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  const setTheme = React.useCallback((t: Theme) => {
    document.cookie = `${COOKIE}=${t}; path=/; max-age=${ONE_YEAR}; SameSite=Lax`;
    setThemeState(t);
  }, []);

  const value = React.useMemo(() => ({ theme, setTheme }), [theme, setTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
