import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adjustItem,
  createItem,
  deleteItem,
  getItem,
  listItemMovements,
  listItems,
  produceItem,
  replaceRecipe,
  updateItem,
  type ItemListParams,
} from "./api";

// Every key starts with "inventory" so one invalidate refreshes lists, details and history.
const root = ["inventory"] as const;

// Keep the old rows while the next page or search loads, but not across the Finished and Raw tabs.
export const useItemList = (p: ItemListParams) =>
  useQuery({
    queryKey: [...root, "list", p],
    queryFn: () => listItems(p),
    placeholderData: (prev, prevQuery) =>
      (prevQuery?.queryKey[2] as ItemListParams | undefined)?.kind === p.kind ? prev : undefined,
  });

export const useItem = (id: string | null) =>
  useQuery({ queryKey: [...root, "item", id], queryFn: () => getItem(id as string), enabled: !!id });

export const useItemMovements = (id: string | null, limit = 10) =>
  useQuery({
    queryKey: [...root, "movements", id, limit],
    queryFn: () => listItemMovements(id as string, limit),
    enabled: !!id,
  });

/** Active raw items for the recipe picker. ponytail: first 100 only. Upgrade path: a searchable combobox. */
export const useRawItems = (enabled: boolean) =>
  useQuery({
    queryKey: [...root, "raw-options"],
    queryFn: () => listItems({ kind: "raw", active: true, limit: 100 }),
    enabled,
  });

function useInventoryMutation<TArgs, TResult>(fn: (a: TArgs) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    // Also on error: a rejected change (409) means the screen was stale.
    onSettled: () => qc.invalidateQueries({ queryKey: root }),
  });
}

export const useCreateItem = () => useInventoryMutation((b: unknown) => createItem(b));
export const useUpdateItem = () => useInventoryMutation((a: { id: string; body: unknown }) => updateItem(a.id, a.body));
export const useDeleteItem = () => useInventoryMutation((id: string) => deleteItem(id));
export const useReplaceRecipe = () => useInventoryMutation((a: { id: string; body: unknown }) => replaceRecipe(a.id, a.body));
export const useAdjustItem = () => useInventoryMutation((a: { id: string; body: unknown }) => adjustItem(a.id, a.body));
export const useProduceItem = () => useInventoryMutation((a: { id: string; body: unknown }) => produceItem(a.id, a.body));
