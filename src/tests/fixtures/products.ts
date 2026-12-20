// JSON copied from the Go struct tags in Leuzien internal/catalog/products.go and internal/media/media.go.
// Go sends null for an empty tags slice and omits empty `components`, `media` and `cost`.

export const media = (id: string, over: Record<string, unknown> = {}) => ({
  id, media_type: "image", url: `https://storage.test/${id}.jpg`, alt_text: null, width: 1200, height: 1200,
  sort_order: 0, is_primary: false, status: "ready", ...over,
});

export const productRow = {
  id: "prod-1", type: "hamper", slug: "claret-christmas-2026", name: "CLARET", short_description: "Warm gift box", description: "A box",
  price: 150000, sale_price: 100000, tags: ["featured", "sale"], sales_quota: 200, sold_count: 42, is_published: true, sort_order: 10,
  remaining: 158, sold_percent: 21,
};

export const productRow2 = {
  ...productRow, id: "prod-2", type: "single", slug: "soap", name: "Soap", short_description: null, description: null,
  price: 25000, sale_price: null, tags: null, sales_quota: null, sold_count: 3, is_published: false, sort_order: 0, remaining: null, sold_percent: null,
};

export const productDetail = {
  ...productRow,
  components: [{ item_id: "fin-1", name: "Linen Spray 50ml", qty: 1 }, { item_id: "fin-2", name: "Butter Cookies", qty: 2 }],
  cost: { unit_cost: 61200, margin: 38800, margin_percent: 38.8, warnings: ["Finished item 'Butter Cookies' has no recipe"] },
  media: [
    media("m-1", { sort_order: 0, is_primary: true }),
    media("m-2", { sort_order: 1 }),
    media("m-3", { sort_order: 2 }),
  ],
};

export const productDetail2 = {
  ...productRow2,
  components: [{ item_id: "fin-1", name: "Linen Spray 50ml", qty: 1 }],
  cost: { unit_cost: 8450, margin: 16550, margin_percent: 66.2, warnings: null },
};

export const finishedItem = (id: string, name: string) => ({
  id, kind: "finished", sku: null, name, description: null, unit: "pcs", stock_qty: 10, low_stock_threshold: null,
  is_low: false, unit_cost: 0, is_active: true, recipe_cost_warning: false,
});
export const fin1 = finishedItem("fin-1", "Linen Spray 50ml");
export const fin2 = finishedItem("fin-2", "Butter Cookies");

export const presign = (id = "m-9") => ({
  media_id: id, upload_url: "https://storage.test/upload/u1", headers: { "Content-Type": "image/jpeg" }, expires_in: 600,
});

export const banner = (id: string, over: Record<string, unknown> = {}) => ({
  id, title: `Banner ${id}`, subtitle: "Sub", cta_label: "Shop now", cta_url: "/shop", image_url: null, sort_order: 0, is_active: true,
  starts_at: null, ends_at: null, ...over,
});

export const store = {
  store_name: "Hachi & Lota", tagline: "Hampers made with care", about: "About us", email: "hello@example.com", phone: "0211234567",
  whatsapp: "081234567890", instagram: "@hachiandlota", tiktok: null, shopee: null, tokopedia: null, address: "Jl. Mawar 1", city: "Jakarta",
  bank_name: "BCA", bank_account: "1234567890", account_name: "Hachi Lota",
};

// ─── Public API (internal/storefront/public.go) ───────────────────────────────

export const publicImage = (n: number, over: Record<string, unknown> = {}) => ({
  url: `https://storage.test/p-${n}.jpg`, alt: `Foto ${n}`, width: 1200, height: 1200, ...over,
});

export const publicProduct = (slug: string, over: Record<string, unknown> = {}) => ({
  id: `id-${slug}`, slug, type: "hamper", name: slug.toUpperCase(), short_description: "Kotak kado hangat",
  price: 150000, sale_price: 100000, effective_price: 100000, tags: ["featured", "sale"],
  sold_count: 42, sales_quota: 200, remaining: 158, is_sold_out: false, primary_image: publicImage(1), ...over,
});

export const publicDetail = (slug: string, over: Record<string, unknown> = {}) => ({
  ...publicProduct(slug), description: "Deskripsi panjang.", images: [publicImage(1), publicImage(2)], videos: [],
  components: [{ name: "Linen Spray", qty: 1 }], ...over,
});

export const publicBanner = (id: string, over: Record<string, unknown> = {}) => ({
  id, title: `Natal ${id}`, subtitle: "Hadiah untuk semua", cta_label: "Belanja", cta_url: "/shop", image_url: `https://storage.test/b-${id}.jpg`, ...over,
});

export const publicStore = {
  store_name: "Hachi & Lota", tagline: "Hamper dibuat dengan cinta", about: "Tentang kami", email: "halo@example.com",
  phone: "021 1234567", whatsapp: "081234567890", instagram: "@hachiandlota", tiktok: null, shopee: "https://shopee.co.id/hachi",
  tokopedia: null, address: "Jl. Mawar 1", city: "Jakarta", settings: { "stock.low_default_threshold": 10 },
};
