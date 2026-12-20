import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listItems } from "@/features/inventory/api";
import {
  createProduct,
  deleteMedia,
  deleteProduct,
  getProduct,
  listProducts,
  reorderMedia,
  updateMedia,
  updateProduct,
  type ProductListParams,
} from "./api";
import { publishBody } from "./schemas";

// Every key starts with "products" so one invalidate refreshes lists and details.
const root = ["products"] as const;

// Keep the old rows while the next page or search loads.
export const useProductList = (p: ProductListParams) =>
  useQuery({ queryKey: [...root, "list", p], queryFn: () => listProducts(p), placeholderData: (prev) => prev });

export const useProduct = (id: string) =>
  useQuery({ queryKey: [...root, "detail", id], queryFn: () => getProduct(id) });

/** Active finished items for the components picker. ponytail: first 100 only. Upgrade path: a searchable combobox. */
export const useFinishedItems = () =>
  useQuery({
    queryKey: [...root, "finished-options"],
    queryFn: () => listItems({ kind: "finished", active: true, limit: 100 }),
  });

function useProductMutation<TArgs, TResult>(fn: (a: TArgs) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSettled: () => qc.invalidateQueries({ queryKey: root }) });
}

export const useCreateProduct = () => useProductMutation((b: unknown) => createProduct(b));
export const useUpdateProduct = () => useProductMutation((a: { id: string; body: unknown }) => updateProduct(a.id, a.body));
export const useDeleteProduct = () => useProductMutation((id: string) => deleteProduct(id));

/** List switch: read the saved product, then send the full body with the flag changed (the API replaces every field). */
export const useTogglePublish = () =>
  useProductMutation(async (a: { id: string; publish: boolean }) => {
    const current = await getProduct(a.id);
    return updateProduct(a.id, publishBody(current, a.publish));
  });

// Presign, upload and complete run in MediaManager and refresh once at the end, so no hook here.
export const useReorderMedia = () => useProductMutation((a: { id: string; ids: string[] }) => reorderMedia(a.id, a.ids));
export const useUpdateMedia = () => useProductMutation((a: { id: string; mediaId: string; body: Parameters<typeof updateMedia>[2] }) => updateMedia(a.id, a.mediaId, a.body));
export const useDeleteMedia = () => useProductMutation((a: { id: string; mediaId: string }) => deleteMedia(a.id, a.mediaId));
