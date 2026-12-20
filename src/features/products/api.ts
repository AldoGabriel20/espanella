import { z } from "zod";
import { call, enc, query, send } from "@/lib/api/admin-http";
import { ListMetaSchema, PresignSchema, ProductSchema, type Presign, type Product } from "./schemas";

export type ProductListParams = {
  type?: "hamper" | "single";
  published?: boolean;
  tag?: string;
  q?: string;
  limit?: number;
  offset?: number;
};

export async function listProducts(p: ProductListParams) {
  const body = await call(
    `/products${query({ type: p.type, published: p.published, tag: p.tag, q: p.q, limit: p.limit ?? 20, offset: p.offset ?? 0 })}`
  );
  return z.object({ data: z.array(ProductSchema), meta: ListMetaSchema }).parse(body);
}

const oneProduct = (body: unknown) => z.object({ data: ProductSchema }).parse(body).data;

export const getProduct = async (id: string): Promise<Product> => oneProduct(await call(`/products/${enc(id)}`));
export const createProduct = async (b: unknown) => oneProduct(await call("/products", send("POST", b)));
export const updateProduct = async (id: string, b: unknown) => oneProduct(await call(`/products/${enc(id)}`, send("PATCH", b)));
export const deleteProduct = async (id: string) => {
  await call(`/products/${enc(id)}`, send("DELETE"));
};

// ─── Media (file 04 section 8.2) ─────────────────────────────────────────────

export async function presignMedia(id: string, input: { filename: string; mime_type: string; size_bytes: number }): Promise<Presign> {
  return z.object({ data: PresignSchema }).parse(await call(`/products/${enc(id)}/media/presign`, send("POST", input))).data;
}

export const completeMedia = async (id: string, b: { media_id: string; width?: number; height?: number }) => {
  await call(`/products/${enc(id)}/media/complete`, send("POST", b));
};
export const reorderMedia = async (id: string, ids: string[]) => {
  await call(`/products/${enc(id)}/media/reorder`, send("PATCH", { ids }));
};
export const updateMedia = async (id: string, mediaId: string, b: { alt_text?: string; is_primary?: boolean }) => {
  await call(`/products/${enc(id)}/media/${enc(mediaId)}`, send("PATCH", b));
};
export const deleteMedia = async (id: string, mediaId: string) => {
  await call(`/products/${enc(id)}/media/${enc(mediaId)}`, send("DELETE"));
};
