import { z } from "zod";
import { ApiFailure, asFailure, call, enc, query, send } from "@/lib/api/admin-http";
import {
  ItemSchema,
  ListMetaSchema,
  MovementSchema,
  ProduceResultSchema,
  type Item,
  type Movement,
  type ProduceResult,
} from "./schemas";

export type ItemListParams = {
  kind?: "raw" | "finished";
  q?: string;
  active?: boolean;
  limit?: number;
  offset?: number;
};

export async function listItems(p: ItemListParams) {
  const body = await call(
    `/items${query({ kind: p.kind, q: p.q, active: p.active, sort: "name", limit: p.limit ?? 20, offset: p.offset ?? 0 })}`
  );
  return z.object({ data: z.array(ItemSchema), meta: ListMetaSchema }).parse(body);
}

export async function getItem(id: string): Promise<Item> {
  return z.object({ data: ItemSchema }).parse(await call(`/items/${enc(id)}`)).data;
}

const oneItem = (body: unknown) => z.object({ data: ItemSchema }).parse(body).data;

export const createItem = async (b: unknown) => oneItem(await call("/items", send("POST", b)));
export const updateItem = async (id: string, b: unknown) => oneItem(await call(`/items/${enc(id)}`, send("PATCH", b)));
export const replaceRecipe = async (id: string, b: unknown) => oneItem(await call(`/items/${enc(id)}/recipe`, send("PUT", b)));
export const deleteItem = async (id: string) => {
  await call(`/items/${enc(id)}`, send("DELETE"));
};
export const adjustItem = async (id: string, b: unknown) => {
  await call(`/items/${enc(id)}/adjust`, send("POST", b));
};

export async function produceItem(id: string, b: unknown): Promise<ProduceResult> {
  return z.object({ data: ProduceResultSchema }).parse(await call(`/items/${enc(id)}/produce`, send("POST", b))).data;
}

export async function listItemMovements(id: string, limit: number): Promise<Movement[]> {
  const body = await call(`/items/${enc(id)}/stock-movements${query({ limit })}`);
  return z.object({ data: z.array(MovementSchema) }).parse(body).data;
}

// Re-exported so the inventory components keep one import.
export { ApiFailure, asFailure };
export type { FailureDetail } from "@/lib/api/admin-http";
