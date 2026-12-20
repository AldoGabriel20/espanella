/** Digits for wa.me. A leading 0 becomes 62. Returns null when there are too few digits. */
export function whatsappDigits(number: string | null | undefined): string | null {
  if (!number) return null;
  let d = number.replace(/\D/g, "");
  if (d.startsWith("0")) d = `62${d.slice(1)}`;
  return d.length >= 8 && d.length <= 15 ? d : null;
}

export function whatsappUrl(number: string | null | undefined, text?: string): string | null {
  const d = whatsappDigits(number);
  if (!d) return null;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** An https URL only. Anything else (javascript:, http:, relative) is dropped. */
export function safeHttpsUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** `@name` or `name` becomes a profile link. A full https URL is kept. */
export function profileUrl(base: string, value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim();
  if (/^https?:/i.test(v)) return safeHttpsUrl(v);
  const handle = v.replace(/^@/, "");
  return /^[A-Za-z0-9._-]{1,60}$/.test(handle) ? `${base}${handle}` : null;
}
