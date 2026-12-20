import { z } from "zod";
import { en } from "@/content/en";

// ─── API shapes (file 04 section 8.2, checked against the Go structs) ────────
// Go sends null for empty slices and omits empty `components` and `media`.

const stringList = z
  .array(z.string())
  .nullish()
  .transform((v) => v ?? []);

export const MediaSchema = z.object({
  id: z.string(),
  media_type: z.enum(["image", "video"]),
  url: z.string(),
  alt_text: z.string().nullable(),
  width: z.number().nullable(),
  height: z.number().nullable(),
  sort_order: z.number(),
  is_primary: z.boolean(),
  status: z.enum(["pending", "ready", "failed"]),
});

export const ProductSchema = z.object({
  id: z.string(),
  type: z.enum(["hamper", "single"]),
  slug: z.string(),
  name: z.string(),
  short_description: z.string().nullable(),
  description: z.string().nullable(),
  price: z.number().int(),
  sale_price: z.number().int().nullable(),
  tags: stringList,
  sales_quota: z.number().int().nullable(),
  sold_count: z.number().int(),
  is_published: z.boolean(),
  sort_order: z.number().int(),
  components: z.array(z.object({ item_id: z.string(), name: z.string().optional(), qty: z.number().int() })).default([]),
  cost: z
    .object({ unit_cost: z.number(), margin: z.number(), margin_percent: z.number(), warnings: stringList })
    .nullish(),
  remaining: z.number().nullable(),
  sold_percent: z.number().nullable(),
  media: z.array(MediaSchema).default([]),
});

export const ListMetaSchema = z.object({ total: z.number(), limit: z.number(), offset: z.number() });

export const PresignSchema = z.object({
  media_id: z.string(),
  upload_url: z.string(),
  headers: z.record(z.string(), z.string()).default({}),
  expires_in: z.number(),
});

export type Product = z.infer<typeof ProductSchema>;
export type Media = z.infer<typeof MediaSchema>;
export type Presign = z.infer<typeof PresignSchema>;

export const TAGS = ["featured", "new", "sale"] as const;
export type Tag = (typeof TAGS)[number];
export const MAX_MEDIA = 12;

// ─── Money and slug helpers ──────────────────────────────────────────────────

/** Keep digits only, drop leading zeros, at most 15 digits (below the safe integer limit). */
export function parseMoney(text: string): string {
  const digits = text.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  return digits.slice(0, 15);
}

export function formatMoney(digits: string): string {
  return digits === "" ? "" : new Intl.NumberFormat("id-ID").format(Number(digits));
}

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// ─── Form ────────────────────────────────────────────────────────────────────

const e = en.productForm.errors;
const whole = (s: string) => /^\d+$/.test(s.trim());

export const productFormSchema = z
  .object({
    type: z.enum(["hamper", "single"]),
    name: z.string().trim().min(1, e.nameRequired).max(200, e.nameTooLong),
    slug: z.string().trim().refine((s) => s === "" || SLUG_RE.test(s), e.slugInvalid),
    short_description: z.string().trim().max(300, e.shortTooLong),
    description: z.string().trim().max(5000, e.descriptionTooLong),
    price: z.string().refine(whole, e.priceRequired),
    sale_price: z.string().refine((s) => s === "" || whole(s), e.moneyInvalid),
    tags: z.array(z.enum(TAGS)),
    sales_quota: z.string().trim().refine((s) => s === "" || whole(s), e.quotaInvalid),
    sort_order: z.string().trim().refine((s) => /^-?\d+$/.test(s), e.sortInvalid),
    is_published: z.boolean(),
    components: z.array(z.object({ item_id: z.string(), qty: z.string() })),
  })
  .superRefine((v, ctx) => {
    const price = whole(v.price) ? Number(v.price) : null;
    if (v.sale_price !== "" && price !== null && Number(v.sale_price) >= price) {
      ctx.addIssue({ code: "custom", path: ["sale_price"], message: e.saleBelowPrice });
    }
    if (v.tags.includes("sale") && v.sale_price === "") {
      ctx.addIssue({ code: "custom", path: ["sale_price"], message: e.saleNeeded });
    }
    const seen = new Set<string>();
    v.components.forEach((c, i) => {
      if (!c.item_id) ctx.addIssue({ code: "custom", path: ["components", i, "item_id"], message: e.componentRequired });
      else if (seen.has(c.item_id)) ctx.addIssue({ code: "custom", path: ["components", i, "item_id"], message: e.componentDuplicate });
      seen.add(c.item_id);
      if (!whole(c.qty) || Number(c.qty) < 1) ctx.addIssue({ code: "custom", path: ["components", i, "qty"], message: e.componentQty });
    });
    if (v.type === "single" && (v.components.length !== 1 || v.components[0].qty.trim() !== "1")) {
      ctx.addIssue({ code: "custom", path: ["components"], message: e.singleOne });
    }
  });

export type ProductFormValues = z.infer<typeof productFormSchema>;

export const emptyProductForm: ProductFormValues = {
  type: "hamper",
  name: "",
  slug: "",
  short_description: "",
  description: "",
  price: "",
  sale_price: "",
  tags: [],
  sales_quota: "",
  sort_order: "0",
  is_published: false,
  components: [],
};

export function formFromProduct(p: Product): ProductFormValues {
  return {
    type: p.type,
    name: p.name,
    slug: p.slug,
    short_description: p.short_description ?? "",
    description: p.description ?? "",
    price: String(p.price),
    sale_price: p.sale_price === null ? "" : String(p.sale_price),
    tags: TAGS.filter((t) => p.tags.includes(t)),
    sales_quota: p.sales_quota === null ? "" : String(p.sales_quota),
    sort_order: String(p.sort_order),
    is_published: p.is_published,
    components: p.components.map((c) => ({ item_id: c.item_id, qty: String(c.qty) })),
  };
}

/**
 * The full body for POST and PATCH. The API replaces every editable field on
 * PATCH, so a missing is_published or sort_order would reset it. `slug` is left
 * out when empty (the server makes one, or keeps the current one).
 * `allow_without_image` is never sent, so the server default (true) applies.
 */
export function productBody(v: ProductFormValues) {
  return {
    type: v.type,
    ...(v.slug ? { slug: v.slug } : {}),
    name: v.name,
    short_description: v.short_description || null,
    description: v.description || null,
    price: Number(v.price),
    sale_price: v.sale_price === "" ? null : Number(v.sale_price),
    tags: TAGS.filter((t) => v.tags.includes(t)),
    sales_quota: v.sales_quota === "" ? null : Number(v.sales_quota),
    sort_order: Number(v.sort_order),
    components: v.components.map((c) => ({ item_id: c.item_id, qty: Number(c.qty) })),
    is_published: v.is_published,
  };
}

/** Same body from a saved product, with the published flag changed. Used by the list switch. */
export function publishBody(p: Product, publish: boolean) {
  return productBody({ ...formFromProduct(p), is_published: publish });
}
