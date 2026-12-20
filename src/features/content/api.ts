import { z } from "zod";
import { call, enc, send } from "@/lib/api/admin-http";
import { PresignSchema, type Presign } from "@/features/products/schemas";
import { BannerSchema, StoreSchema, type Banner, type Store } from "./schemas";

export async function listBanners(): Promise<Banner[]> {
  return z.object({ data: z.array(BannerSchema) }).parse(await call("/banners")).data;
}

const oneBanner = (body: unknown) => z.object({ data: BannerSchema }).parse(body).data;

export const createBanner = async (b: unknown) => oneBanner(await call("/banners", send("POST", b)));
export const updateBanner = async (id: string, b: unknown) => oneBanner(await call(`/banners/${enc(id)}`, send("PATCH", b)));
export const deleteBanner = async (id: string) => {
  await call(`/banners/${enc(id)}`, send("DELETE"));
};
export const reorderBanners = async (ids: string[]) => {
  await call("/banners/reorder", send("PATCH", { ids }));
};

export async function presignBannerImage(id: string, input: { filename: string; mime_type: string; size_bytes: number }): Promise<Presign> {
  return z.object({ data: PresignSchema }).parse(await call(`/banners/${enc(id)}/image/presign`, send("POST", input))).data;
}
export const completeBannerImage = async (id: string) => {
  await call(`/banners/${enc(id)}/image/complete`, send("POST"));
};

export async function getStore(): Promise<Store> {
  return z.object({ data: StoreSchema }).parse(await call("/store")).data;
}
export async function putStore(b: unknown): Promise<Store> {
  return z.object({ data: StoreSchema }).parse(await call("/store", send("PUT", b))).data;
}
