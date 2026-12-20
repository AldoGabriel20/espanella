const KEY = "hl_client_ref";

/** One client_ref per checkout attempt. A retry reuses it until the order is placed. */
export function clientRef(): string {
  const existing = sessionStorage.getItem(KEY);
  if (existing) return existing;
  const next = crypto.randomUUID();
  sessionStorage.setItem(KEY, next);
  return next;
}

export function clearClientRef(): void {
  sessionStorage.removeItem(KEY);
}
