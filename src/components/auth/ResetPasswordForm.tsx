"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { Field } from "@/components/auth/Field";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { PasswordRules } from "@/components/auth/PasswordRules";
import { id } from "@/content/id";
import { failureMessage, postJson } from "@/features/auth/api";
import { resetSchema, type ResetValues } from "@/features/auth/schemas";

const t = id.auth;

export function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";

  const [error, setError] = React.useState<{ message: string; requestId?: string } | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { password: "", confirm: "" },
  });

  async function onSubmit(values: ResetValues) {
    setError(null);
    if (!token) {
      setError({ message: t.reset.invalidLink });
      return;
    }
    const r = await postJson("/api/auth/reset-password", { token, new_password: values.password });
    if (!r.ok) {
      setError({
        message: r.status === 400 ? t.reset.invalidLink : failureMessage(r),
        requestId: r.requestId,
      });
      return;
    }
    router.push("/login?reset=success");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {error && <AuthAlert {...error} />}

      <Field name="password" label={t.newPassword} error={errors.password?.message}>
        <PasswordInput autoComplete="new-password" disabled={isSubmitting} {...register("password")} />
      </Field>
      <PasswordRules value={watch("password")} />

      <Field name="confirm" label={t.confirmPassword} error={errors.confirm?.message}>
        <PasswordInput autoComplete="new-password" disabled={isSubmitting} {...register("confirm")} />
      </Field>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? t.reset.submitting : t.reset.submit}
      </Button>
    </form>
  );
}
