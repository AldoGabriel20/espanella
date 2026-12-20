"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { Field } from "@/components/auth/Field";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { PasswordRules } from "@/components/auth/PasswordRules";
import { id } from "@/content/id";
import { failureMessage, postJson } from "@/features/auth/api";
import { landingFor } from "@/features/auth/redirect";
import { registerSchema, type RegisterValues } from "@/features/auth/schemas";

const t = id.auth;

export function RegisterForm() {
  const router = useRouter();
  const [error, setError] = React.useState<{ message: string; requestId?: string } | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { full_name: "", email: "", phone: "", password: "" },
  });

  async function onSubmit(values: RegisterValues) {
    setError(null);
    const { phone, ...rest } = values;
    const r = await postJson("/api/auth/register", { ...rest, ...(phone.trim() ? { phone: phone.trim() } : {}) });
    if (!r.ok) {
      if (r.status === 409) {
        setFieldError("email", { message: t.register.emailTaken });
      } else {
        setError({ message: failureMessage(r), requestId: r.requestId });
      }
      return;
    }

    // File 04: register returns the user and no tokens, so sign in with a second call.
    const login = await postJson("/api/auth/login", { email: values.email, password: values.password });
    router.push(login.ok ? landingFor(login.data?.data?.user?.role) : "/login");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {error && <AuthAlert {...error} />}

      <Field name="full_name" label={t.fullName} error={errors.full_name?.message}>
        <Input type="text" autoComplete="name" disabled={isSubmitting} {...register("full_name")} />
      </Field>

      <Field name="email" label={t.email} error={errors.email?.message}>
        <Input
          type="email"
          autoComplete="email"
          placeholder={t.emailPlaceholder}
          disabled={isSubmitting}
          {...register("email")}
        />
      </Field>

      <Field name="phone" label={t.phone} optional error={errors.phone?.message}>
        <Input type="tel" inputMode="tel" autoComplete="tel" disabled={isSubmitting} {...register("phone")} />
      </Field>

      <Field name="password" label={t.password} error={errors.password?.message}>
        <PasswordInput autoComplete="new-password" disabled={isSubmitting} {...register("password")} />
      </Field>
      <PasswordRules value={watch("password")} />

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? t.register.submitting : t.register.submit}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        {t.register.haveAccount}{" "}
        <Link href="/login" className="text-forest hover:underline font-medium">
          {t.register.signIn}
        </Link>
      </p>
    </form>
  );
}
