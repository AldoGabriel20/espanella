"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { FailureNote, FormField, touch } from "@/components/shared/form-fields";
import { en } from "@/content/en";
import { asFailure, type ApiFailure } from "@/lib/api/admin-http";
import { usePutStore, useStore } from "../hooks";
import { formFromStore, storeBody, storeFormSchema, type Store, type StoreFormValues } from "../schemas";

const t = en.storeProfile;
type Name = keyof StoreFormValues;

const GROUPS: { title: string; fields: Name[] }[] = [
  { title: t.groups.store, fields: ["store_name", "tagline", "about"] },
  { title: t.groups.contact, fields: ["email", "phone", "whatsapp"] },
  { title: t.groups.channels, fields: ["instagram", "tiktok", "shopee", "tokopedia"] },
  { title: t.groups.address, fields: ["address", "city"] },
  { title: t.groups.bank, fields: ["bank_name", "bank_account", "account_name"] },
];

function Form({ store }: { store: Store }) {
  const save = usePutStore();
  const [failure, setFailure] = React.useState<ApiFailure | null>(null);
  const [done, setDone] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<StoreFormValues>({ resolver: zodResolver(storeFormSchema), defaultValues: formFromStore(store) });

  async function onSubmit(values: StoreFormValues) {
    setFailure(null);
    setDone(false);
    try {
      const saved = await save.mutateAsync(storeBody(values));
      reset(formFromStore(saved));
      setDone(true);
    } catch (err) {
      setFailure(asFailure(err));
    }
  }

  const control = (name: Name) => {
    const common = { disabled: save.isPending, ...register(name) };
    if (name === "about") return <Textarea rows={4} {...common} />;
    // Bank details are never autofilled or kept by the browser.
    const bank = name.startsWith("bank") || name === "account_name";
    return <Input type={name === "email" ? "email" : "text"} autoComplete={bank ? "off" : name === "email" ? "email" : "off"} className={touch} {...common} />;
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
      <div aria-live="polite">
        {done && <p role="status" className="rounded-lg border border-forest/40 bg-forest-light/50 px-4 py-3 text-sm text-forest">{t.saved}</p>}
      </div>
      {failure && <FailureNote failure={failure} />}

      {GROUPS.map((g) => (
        <section key={g.title} className="space-y-4 rounded-lg border bg-card p-4 sm:p-6">
          <h2 className="text-base font-semibold">{g.title}</h2>
          {g.title === t.groups.bank && <p className="text-xs text-muted-foreground">{t.bankNote}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            {g.fields.map((name) => (
              <div key={name} className={name === "about" || name === "address" || name === "tagline" ? "sm:col-span-2" : undefined}>
                <FormField name={`store-${name}`} label={t.fields[name]} error={errors[name]?.message} required={name === "store_name"} optional={name !== "store_name" && name !== "tagline" && name !== "about"}>
                  {control(name)}
                </FormField>
              </div>
            ))}
          </div>
        </section>
      ))}

      <div className="flex justify-end">
        <Button type="submit" className={touch} disabled={!isDirty || save.isPending}>
          {save.isPending ? en.common.saving : t.save}
        </Button>
      </div>
    </form>
  );
}

export function StoreForm() {
  const q = useStore();
  if (q.isLoading) {
    return (
      <div className="space-y-3" aria-busy="true" data-testid="store-loading">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (q.isError) {
    return (
      <div className="space-y-3">
        <FailureNote failure={asFailure(q.error)} title={t.loadError} />
        <Button variant="outline" className={touch} onClick={() => q.refetch()}>
          {en.common.tryAgain}
        </Button>
      </div>
    );
  }
  return q.data ? <Form store={q.data} /> : null;
}
