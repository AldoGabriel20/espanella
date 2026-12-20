import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createBanner, deleteBanner, getStore, listBanners, putStore, reorderBanners, updateBanner } from "./api";
import { activeBody } from "./schemas";

// Every key starts with "content" so one invalidate refreshes banners and the store.
const root = ["content"] as const;

export const useBanners = () => useQuery({ queryKey: [...root, "banners"], queryFn: listBanners });
export const useStore = () => useQuery({ queryKey: [...root, "store"], queryFn: getStore });

function useContentMutation<TArgs, TResult>(fn: (a: TArgs) => Promise<TResult>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSettled: () => qc.invalidateQueries({ queryKey: root }) });
}

export const useCreateBanner = () => useContentMutation((b: unknown) => createBanner(b));
export const useUpdateBanner = () => useContentMutation((a: { id: string; body: unknown }) => updateBanner(a.id, a.body));
export const useDeleteBanner = () => useContentMutation((id: string) => deleteBanner(id));
export const useReorderBanners = () => useContentMutation((ids: string[]) => reorderBanners(ids));
export const usePutStore = () => useContentMutation((b: unknown) => putStore(b));

/** Card switch: the list already has every field, so send them all with the flag changed (the API replaces every field). */
export const useToggleBanner = () =>
  useContentMutation((a: { banner: Parameters<typeof activeBody>[0]; active: boolean }) =>
    updateBanner(a.banner.id, activeBody(a.banner, a.active))
  );
