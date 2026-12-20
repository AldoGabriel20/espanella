import { z } from "zod";
import { en } from "@/content/en";
import {
  ItemSchema,
  ListMetaSchema,
  MovementSchema,
  ProduceResultSchema,
  type Item,
  type Movement,
  type ProduceResult,
} from "./schemas";

export type FailureDetail = { field?: string; message: string };

/** A failed call, mapped from the file 04 error body. Status 0 means the network failed. */
export class ApiFailure extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    public readonly details: FailureDetail[] = [],
    public readonly requestId?: string
  ) {
    super(message);
    this.name = "ApiFailure";
  }
}

function generic(status: number): string {
  if (status === 0) return en.common.unreachable;
  if (status === 429) return en.common.rateLimited;
  return en.common.genericError;
}

/** Call the BFF and return the parsed JSON body (null for 204). Throws ApiFailure. */
async function call(path: string, init: RequestInit = {}): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`/api/admin${path}`, {
      ...init,
      headers: init.body ? { "Content-Type": "application/json" } : undefined,
    });
  } catch {
    throw new ApiFailure(0, generic(0));
  }
  if (res.status === 204) return null;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const e = body?.error;
    // 5xx and 429 keep a generic message. The server message is safe for 4xx only.
    const message = res.status < 500 && res.status !== 429 && typeof e?.message === "string" ? e.message : generic(res.status);
    throw new ApiFailure(res.status, message, e?.code, Array.isArray(e?.details) ? e.details : [], e?.request_id);
  }
  return body;
}

function query(params: Record<string, string | number | boolean | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
}

const enc = encodeURIComponent;

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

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

/** Any thrown value as an ApiFailure, so the UI has one shape to show. */
export function asFailure(err: unknown): ApiFailure {
  return err instanceof ApiFailure ? err : new ApiFailure(500, en.common.genericError);
}
