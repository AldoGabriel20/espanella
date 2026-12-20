/**
 * Runs in <head> before first paint, so the page never flashes the wrong theme.
 * It reads the `hl_theme` cookie (light, dark or system) and the OS setting.
 * The server never reads the cookie, so pages stay static (T5.1 decision D3).
 */
export const themeScript = `(function(){try{var m=document.cookie.match(/(?:^|; )hl_theme=([^;]*)/);var t=m?m[1]:"system";var d=t==="dark"||(t!=="light"&&!!window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light"}catch(e){}})();`;
