"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { Field } from "@/components/auth/Field";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { id } from "@/content/id";
import { failureMessage, postJson } from "@/features/auth/api";
import { landingFor, safeNext } from "@/features/auth/redirect";
import { loginSchema, type LoginValues } from "@/features/auth/schemas";

const t = id.auth;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const resetSuccess = searchParams.get("reset") === "success";

  const [error, setError] = React.useState<{ message: string; requestId?: string } | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginValues) {
    setError(null);
    const r = await postJson("/api/auth/login", values);
    if (!r.ok) {
      setError({
        message: r.status === 401 ? t.login.badCredentials : failureMessage(r),
        requestId: r.requestId,
      });
      return;
    }
    router.push(safeNext(searchParams.get("next")) ?? landingFor(r.data?.data?.user?.role));
    router.refresh();
  }

  return (
    <form method="post" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {resetSuccess && (
        <Alert variant="success">
          <p className="text-sm">{t.login.resetSuccess}</p>
        </Alert>
      )}

      {error && <AuthAlert {...error} />}

      <Field name="email" label={t.email} error={errors.email?.message}>
        <Input
          type="email"
          autoComplete="email"
          placeholder={t.emailPlaceholder}
          disabled={isSubmitting}
          {...register("email")}
        />
      </Field>

      <Field name="password" label={t.password} error={errors.password?.message}>
        <PasswordInput autoComplete="current-password" disabled={isSubmitting} {...register("password")} />
      </Field>

      <div className="text-right">
        <Link
          href="/forgot-password"
          className="text-xs text-muted-foreground hover:text-foreground hover:underline"
        >
          {t.login.forgot}
        </Link>
      </div>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? t.login.submitting : t.login.submit}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        {t.login.noAccount}{" "}
        <Link href="/register" className="text-forest hover:underline font-medium">
          {t.login.createOne}
        </Link>
      </p>
    </form>
  );
}
