import { z } from "zod";

// ─── Public API shapes (file 04 section 4, checked against internal/storefront/public.go) ───
// Go sends null for empty slices. Cost, stock and bank fields never come from these routes,
// and the schemas do not keep them even if a response wrongly had them.

const list = <T extends z.ZodTypeAny>(item: T) =>
  z
    .array(item)
    .nullish()
    .transform((v) => v ?? []);

export const ImageSchema = z.object({
  url: z.string(),
  alt: z.string().nullable(),
  width: z.number().nullable(),
  height: z.number().nullable(),
});

export const PublicProductSchema = z.object({
  id: z.string(),
  slug: z.string(),
  type: z.enum(["hamper", "single"]),
  name: z.string(),
  short_description: z.string().nullable(),
  price: z.number(),
  sale_price: z.number().nullable(),
  effective_price: z.number(),
  tags: list(z.string()),
  sold_count: z.number(),
  sales_quota: z.number().nullable(),
  remaining: z.number().nullable(),
  is_sold_out: z.boolean(),
  primary_image: ImageSchema.nullable(),
});

export const PublicDetailSchema = PublicProductSchema.extend({
  description: z.string().nullable(),
  images: list(ImageSchema),
  videos: list(ImageSchema),
  components: list(z.object({ name: z.string(), qty: z.number() })),
});

export const PublicBannerSchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string().nullable(),
  cta_label: z.string().nullable(),
  cta_url: z.string().nullable(),
  image_url: z.string().nullable(),
});

const text = z.string().nullish().transform((v) => v ?? null);

export const PublicStoreSchema = z.object({
  store_name: z.string(),
  tagline: z.string().default(""),
  about: z.string().default(""),
  email: text,
  phone: text,
  whatsapp: text,
  instagram: text,
  tiktok: text,
  shopee: text,
  tokopedia: text,
  address: text,
  city: text,
});

export const MetaSchema = z.object({ total: z.number(), limit: z.number(), offset: z.number() });

export type PublicProduct = z.infer<typeof PublicProductSchema>;
export type PublicDetail = z.infer<typeof PublicDetailSchema>;
export type PublicBanner = z.infer<typeof PublicBannerSchema>;
export type PublicStore = z.infer<typeof PublicStoreSchema>;
export type PublicImage = z.infer<typeof ImageSchema>;
