"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, type Control, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { FailureNote, FormField } from "@/components/shared/form-fields";
import { en } from "@/content/en";
import { asFailure, type ApiFailure } from "@/lib/api/admin-http";
import { formatIDR } from "@/lib/utils/currency";
import { useCreateProduct, useUpdateProduct } from "../hooks";
import {
  TAGS,
  emptyProductForm,
  formFromProduct,
  productBody,
  productFormSchema,
  type Product,
  type ProductFormValues,
} from "../schemas";
import { ComponentsEditor } from "./ComponentsEditor";
import { MediaManager } from "./MediaManager";
import { MoneyInput } from "./MoneyInput";
import { StickySaveBar } from "./StickySaveBar";

const t = en.productForm;

type Props = {
  /** Present means edit. Absent means create. */
  product?: Product;
  /** Show the "created" message once, after the redirect from the new-product page. */
  created?: boolean;
};

// FormField hands id and aria props to its child, so a Controller needs a component that forwards them.
type MoneyFieldProps = { control: Control<ProductFormValues>; name: "price" | "sale_price" } & Omit<React.ComponentProps<typeof MoneyInput>, "value" | "onValueChange">;
const MoneyField = ({ control, name, ...props }: MoneyFieldProps) => (
  <Controller control={control} name={name} render={({ field }) => <MoneyInput value={field.value} onValueChange={field.onChange} onBlur={field.onBlur} {...props} />} />
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-4 rounded-lg border bg-card p-4 sm:p-6">
    <h2 className="text-base font-semibold">{title}</h2>
    {children}
  </section>
);

/** All messages in a react-hook-form error tree, in order. */
function messagesOf(errors: FieldErrors): string[] {
  const out: string[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    const n = node as { message?: unknown; [k: string]: unknown };
    if (typeof n.message === "string") out.push(n.message);
    for (const [k, v] of Object.entries(n)) if (k !== "ref" && k !== "message" && k !== "type") walk(v);
  };
  walk(errors);
  return Array.from(new Set(out));
}

export function ProductForm({ product, created }: Props) {
  const router = useRouter();
  const editing = !!product;
  const create = useCreateProduct();
  const update = useUpdateProduct();

  const [failure, setFailure] = React.useState<ApiFailure | null>(null);
  const [status, setStatus] = React.useState<string | null>(created && product ? en.products.created(product.name) : null);
  const [summary, setSummary] = React.useState<string[] | null>(null);
  const [typeNotice, setTypeNotice] = React.useState<string | null>(null);
  const summaryRef = React.useRef<HTMLDivElement>(null);

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    // The error summary takes focus on a failed submit, so the form must not steal it.
    shouldFocusError: false,
    defaultValues: product ? formFromProduct(product) : emptyProductForm,
  });
  const { register, handleSubmit, control, watch, reset, setError, formState } = form;
  const { errors, isDirty } = formState;
  const [type, tags] = watch(["type", "tags"]);

  // A failed submit moves focus to the error summary (file 06 section 10).
  React.useEffect(() => {
    if (summary) summaryRef.current?.focus();
  }, [summary]);

  // Warn before leaving with unsaved changes.
  React.useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  async function onSubmit(values: ProductFormValues) {
    setFailure(null);
    setStatus(null);
    setSummary(null);
    try {
      const body = productBody(values);
      if (product) {
        const saved = await update.mutateAsync({ id: product.id, body });
        reset(formFromProduct(saved));
        setStatus(en.products.saved(saved.name));
      } else {
        const made = await create.mutateAsync(body);
        router.push(`/admin/products/${encodeURIComponent(made.id)}?created=1`);
      }
    } catch (err) {
      const f = asFailure(err);
      if (f.status === 409) setError("slug", { message: t.slugTaken });
      else setFailure(f);
    }
  }

  const saving = create.isPending || update.isPending;
  const compErrors = errors.components;
  const listError = compErrors && !Array.isArray(compErrors) ? compErrors.message ?? compErrors.root?.message : (compErrors as { root?: { message?: string } } | undefined)?.root?.message;
  const knownNames = Object.fromEntries((product?.components ?? []).map((c) => [c.item_id, c.name ?? c.item_id]));
  const soldPercent = product?.sold_percent ?? null;

  return (
    <form
      onSubmit={handleSubmit(onSubmit, (errs) => setSummary(messagesOf(errs)))}
      className="grid gap-6 pb-6 lg:grid-cols-3"
      noValidate
    >
      <div className="space-y-6 lg:col-span-3" aria-live="polite">
        {status && <p role="status" className="rounded-lg border border-forest/40 bg-forest-light/50 px-4 py-3 text-sm text-forest">{status}</p>}
        {failure && <FailureNote failure={failure} />}
        {summary && summary.length > 0 && (
          <div ref={summaryRef} tabIndex={-1} role="alert" className="rounded-lg border border-destructive/50 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            <p>{t.summary}</p>
            <ul className="mt-1 list-disc pl-5">
              {summary.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="space-y-6 lg:col-span-2">
        <Section title={t.basics}>
          {editing ? (
            <div className="text-sm">
              <span className="font-medium">{t.type}: </span>
              <span>{product.type === "hamper" ? en.products.hamper : en.products.single}</span>
              <p className="text-xs text-muted-foreground">{t.typeFixed}</p>
            </div>
          ) : (
            <fieldset className="space-y-1.5">
              <legend className="text-sm font-medium">{t.type}</legend>
              <Controller
                control={control}
                name="type"
                render={({ field }) => (
                  <div className="flex gap-4">
                    {(["hamper", "single"] as const).map((k) => (
                      <label key={k} className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
                        <input
                          type="radio"
                          name="type"
                          value={k}
                          checked={field.value === k}
                          onChange={() => {
                            if (k === "single" && watch("components").length > 1) {
                              setTypeNotice(en.components.singleNotice);
                              return;
                            }
                            setTypeNotice(null);
                            field.onChange(k);
                          }}
                        />
                        {k === "hamper" ? en.products.hamper : en.products.single}
                      </label>
                    ))}
                  </div>
                )}
              />
              {typeNotice && <p role="alert" className="text-xs text-destructive">{typeNotice}</p>}
            </fieldset>
          )}

          <FormField name="product-name" label={t.name} error={errors.name?.message} required>
            <Input type="text" autoComplete="off" {...register("name")} />
          </FormField>
          <FormField name="product-slug" label={t.slug} error={errors.slug?.message} hint={t.slugHint} optional>
            <Input type="text" autoComplete="off" {...register("slug")} />
          </FormField>
          <FormField name="product-short" label={t.shortDescription} error={errors.short_description?.message} optional>
            <Input type="text" {...register("short_description")} />
          </FormField>
          <FormField name="product-description" label={t.description} error={errors.description?.message} optional>
            <Textarea rows={5} {...register("description")} />
          </FormField>
        </Section>

        <Section title={t.pricing}>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="product-price" label={t.price} error={errors.price?.message} required>
              <MoneyField control={control} name="price" />
            </FormField>
            <FormField name="product-sale-price" label={t.salePrice} error={errors.sale_price?.message} hint={t.salePriceHint} optional>
              <MoneyField control={control} name="sale_price" />
            </FormField>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">{t.tagsLegend}</legend>
            {TAGS.map((tag) => (
              <label key={tag} className="flex min-h-11 items-start gap-2 text-sm md:min-h-0">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={tags.includes(tag)}
                  onChange={(e) =>
                    form.setValue("tags", e.target.checked ? [...tags, tag] : tags.filter((x) => x !== tag), { shouldDirty: true })
                  }
                />
                <span>
                  {en.products.tags[tag]}
                  <span className="block text-xs text-muted-foreground">{t.tagHelp[tag]}</span>
                </span>
              </label>
            ))}
          </fieldset>
        </Section>

        <Section title={t.components}>
          <Controller
            control={control}
            name="components"
            render={({ field }) => (
              <ComponentsEditor
                type={type}
                value={field.value}
                onChange={field.onChange}
                knownNames={knownNames}
                errors={Array.isArray(compErrors) ? compErrors.map((c) => ({ item_id: c?.item_id?.message, qty: c?.qty?.message })) : []}
              />
            )}
          />
          {listError && <p className="text-xs text-destructive">{listError}</p>}
        </Section>

        <Section title={t.media}>
          {product ? (
            <MediaManager productId={product.id} media={product.media} />
          ) : (
            <>
              <p className="text-sm text-muted-foreground">{t.saveFirst}</p>
              <p className="text-xs text-muted-foreground">{en.media.noPhoto}</p>
            </>
          )}
        </Section>
      </div>

      <div className="space-y-6">
        <Section title={t.sales}>
          <FormField name="product-quota" label={t.quota} error={errors.sales_quota?.message} hint={t.quotaHint} optional>
            <Input type="text" inputMode="numeric" autoComplete="off" {...register("sales_quota")} />
          </FormField>
          {product && (
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t.soldCount}</dt>
                <dd className="font-medium tabular-nums">{product.sold_count}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t.remaining}</dt>
                <dd className="font-medium tabular-nums">{product.remaining ?? t.unlimited}</dd>
              </div>
              {soldPercent !== null && (
                <div
                  role="progressbar"
                  aria-label={t.soldCount}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(soldPercent)}
                  className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"
                >
                  <div className="h-full bg-primary" style={{ width: `${Math.min(100, soldPercent)}%` }} />
                </div>
              )}
            </dl>
          )}
        </Section>

        <Section title={t.visibility}>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="product-published" className="text-sm font-medium">
              {t.isPublished}
            </label>
            <Controller
              control={control}
              name="is_published"
              render={({ field }) => <Switch id="product-published" checked={field.value} onCheckedChange={field.onChange} />}
            />
          </div>
          <p className="text-xs text-muted-foreground">{t.publishHint}</p>
          <FormField name="product-sort" label={t.sortOrder} error={errors.sort_order?.message} hint={t.sortHint} required>
            <Input type="text" inputMode="numeric" autoComplete="off" {...register("sort_order")} />
          </FormField>
        </Section>

        {product && (
          <Section title={t.cost}>
            {product.cost ? (
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t.unitCost}</dt>
                  <dd className="font-medium tabular-nums">{formatIDR(product.cost.unit_cost)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{t.margin}</dt>
                  <dd className="font-medium tabular-nums">
                    {formatIDR(product.cost.margin)} ({product.cost.margin_percent}%)
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">{t.noCost}</p>
            )}
            {product.cost?.warnings.map((w) => (
              <p key={w} className="text-xs text-amber-700">
                {w}
              </p>
            ))}
            <p className="text-xs text-muted-foreground">{t.costNote}</p>
          </Section>
        )}
      </div>

      <StickySaveBar
        visible={!editing || isDirty}
        saving={saving}
        submitLabel={editing ? t.submitSave : t.submitCreate}
        onDiscard={editing ? () => { reset(); setSummary(null); } : undefined}
      />
    </form>
  );
}
