import { z } from "zod";
import { en } from "@/content/en";

// ─── API shapes (file 04 section 12, checked against the Go structs) ─────────

export const BannerSchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string().nullable(),
  cta_label: z.string().nullable(),
  cta_url: z.string().nullable(),
  image_url: z.string().nullable(),
  sort_order: z.number(),
  is_active: z.boolean(),
  starts_at: z.string().nullable(),
  ends_at: z.string().nullable(),
});

const nullableText = z.string().nullish().transform((v) => v ?? null);

// Go sends the bank fields only on the admin call.
export const StoreSchema = z.object({
  store_name: z.string(),
  tagline: z.string(),
  about: z.string(),
  email: nullableText,
  phone: nullableText,
  whatsapp: nullableText,
  instagram: nullableText,
  tiktok: nullableText,
  shopee: nullableText,
  tokopedia: nullableText,
  address: nullableText,
  city: nullableText,
  bank_name: nullableText,
  bank_account: nullableText,
  account_name: nullableText,
});

export type Banner = z.infer<typeof BannerSchema>;
export type Store = z.infer<typeof StoreSchema>;

// ─── Dates: the API takes RFC 3339. The admin types Jakarta time (UTC+7, no daylight saving). ───

const ZONE = "Asia/Jakarta";
const OFFSET = "+07:00";

/** `2026-12-20T00:00` (datetime-local) to `2026-12-20T00:00:00+07:00`. Empty gives null. */
export function toApiDate(local: string): string | null {
  const v = local.trim();
  if (v === "") return null;
  return `${v.length === 16 ? `${v}:00` : v}${OFFSET}`;
}

/** An ISO time to the `YYYY-MM-DDTHH:mm` value of a datetime-local input, in Jakarta time. */
export function fromApiDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(d)
      .map((p) => [p.type, p.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

const dayFmt = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, day: "numeric", month: "short", year: "numeric" });

export function scheduleText(b: Pick<Banner, "starts_at" | "ends_at">): string {
  const t = en.banners;
  const from = b.starts_at ? dayFmt.format(new Date(b.starts_at)) : null;
  const to = b.ends_at ? dayFmt.format(new Date(b.ends_at)) : null;
  if (from && to) return t.scheduleBetween(from, to);
  if (from) return t.scheduleFrom(from);
  if (to) return t.scheduleUntil(to);
  return t.scheduleAlways;
}

// ─── Banner form ─────────────────────────────────────────────────────────────

const e = en.banners.errors;

/** A path on this site, or an https link. The server checks the same rule. */
export function isValidCtaUrl(u: string): boolean {
  return u === "" || (u.startsWith("/") && !u.startsWith("//") && !u.startsWith("/\\")) || u.startsWith("https://");
}

const dateField = z
  .string()
  .refine((s) => s === "" || (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}:00${OFFSET}`).getTime())), e.dateInvalid);

export const bannerFormSchema = z
  .object({
    title: z.string().trim().min(1, e.titleRequired).max(200, e.titleTooLong),
    subtitle: z.string().trim().max(300, e.subtitleTooLong),
    cta_label: z.string().trim().max(60, e.labelTooLong),
    cta_url: z.string().trim().max(500, e.urlTooLong).refine(isValidCtaUrl, e.urlInvalid),
    is_active: z.boolean(),
    starts_at: dateField,
    ends_at: dateField,
  })
  .refine((v) => v.starts_at === "" || v.ends_at === "" || v.ends_at > v.starts_at, { message: e.endBeforeStart, path: ["ends_at"] });

export type BannerFormValues = z.infer<typeof bannerFormSchema>;

export const emptyBannerForm: BannerFormValues = { title: "", subtitle: "", cta_label: "", cta_url: "", is_active: true, starts_at: "", ends_at: "" };

export const formFromBanner = (b: Banner): BannerFormValues => ({
  title: b.title,
  subtitle: b.subtitle ?? "",
  cta_label: b.cta_label ?? "",
  cta_url: b.cta_url ?? "",
  is_active: b.is_active,
  starts_at: fromApiDate(b.starts_at),
  ends_at: fromApiDate(b.ends_at),
});

/** The API replaces every banner field on PATCH, so every field is always sent. */
export function bannerBody(v: BannerFormValues) {
  return {
    title: v.title,
    subtitle: v.subtitle || null,
    cta_label: v.cta_label || null,
    cta_url: v.cta_url || null,
    is_active: v.is_active,
    starts_at: toApiDate(v.starts_at),
    ends_at: toApiDate(v.ends_at),
  };
}

/** The same body from a saved banner with one flag changed. Used by the card switch. */
export const activeBody = (b: Banner, active: boolean) => bannerBody({ ...formFromBanner(b), is_active: active });

// ─── Store form ──────────────────────────────────────────────────────────────

export const STORE_FIELDS = [
  "store_name", "tagline", "about", "email", "phone", "whatsapp", "instagram", "tiktok", "shopee", "tokopedia", "address", "city",
  "bank_name", "bank_account", "account_name",
] as const;

export const STORE_LIMITS: Record<(typeof STORE_FIELDS)[number], number> = {
  store_name: 100, tagline: 200, about: 2000, email: 254, phone: 30, whatsapp: 30, instagram: 200, tiktok: 200, shopee: 200, tokopedia: 200,
  address: 300, city: 100, bank_name: 100, bank_account: 50, account_name: 100,
};

const se = en.storeProfile.errors;
const text = (key: keyof typeof STORE_LIMITS) => z.string().trim().max(STORE_LIMITS[key], se.tooLong(STORE_LIMITS[key]));

export const storeFormSchema = z.object({
  store_name: text("store_name").min(1, se.nameRequired),
  tagline: text("tagline"),
  about: text("about"),
  email: text("email").refine((s) => s === "" || z.string().email().safeParse(s).success, se.emailInvalid),
  phone: text("phone"),
  whatsapp: text("whatsapp"),
  instagram: text("instagram"),
  tiktok: text("tiktok"),
  shopee: text("shopee"),
  tokopedia: text("tokopedia"),
  address: text("address"),
  city: text("city"),
  bank_name: text("bank_name"),
  bank_account: text("bank_account"),
  account_name: text("account_name"),
});

export type StoreFormValues = z.infer<typeof storeFormSchema>;

export const formFromStore = (s: Store): StoreFormValues =>
  Object.fromEntries(STORE_FIELDS.map((k) => [k, s[k] ?? ""])) as StoreFormValues;

/** The API replaces the whole profile. The first three are text, the rest are null when empty. */
export function storeBody(v: StoreFormValues) {
  return Object.fromEntries(
    STORE_FIELDS.map((k) => [k, k === "store_name" || k === "tagline" || k === "about" ? v[k] : v[k] || null])
  );
}
