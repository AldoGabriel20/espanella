export type CatalogItem = { id: string; name: string; kind: string };

/** Accept may only use active finished items. */
export function assertFinished(items: CatalogItem[], itemId: string): string | null {
  const item = items.find((i) => i.id === itemId);
  if (!item) return "Choose a finished item.";
  if (item.kind !== "finished") return "Components must be finished items.";
  return null;
}
