"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { Field } from "@/components/auth/Field";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { PasswordRules } from "@/components/auth/PasswordRules";
import { id } from "@/content/id";
import { failureMessage, postJson } from "@/features/auth/api";
import { changePasswordSchema, type ChangePasswordValues } from "@/features/auth/schemas";

const t = id.auth;
const empty = { current_password: "", new_password: "", confirm: "" };

export function ChangePasswordForm() {
  const [error, setError] = React.useState<{ message: string; requestId?: string } | null>(null);
  const [done, setDone] = React.useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: empty,
  });

  async function onSubmit(values: ChangePasswordValues) {
    setError(null);
    setDone(false);
    const r = await postJson("/api/auth/change-password", {
      current_password: values.current_password,
      new_password: values.new_password,
    });
    if (!r.ok) {
      if (r.status === 400) {
        setFieldError("current_password", { message: id.security.wrongCurrent });
      } else {
        setError({ message: failureMessage(r), requestId: r.requestId });
      }
      reset(empty, { keepErrors: true });
      return;
    }
    reset(empty);
    setDone(true);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {done && (
        <Alert variant="success">
          <p className="text-sm">{id.security.success}</p>
        </Alert>
      )}
      {error && <AuthAlert {...error} />}

      <Field name="current_password" label={id.security.currentPassword} error={errors.current_password?.message}>
        <PasswordInput autoComplete="current-password" disabled={isSubmitting} {...register("current_password")} />
      </Field>

      <Field name="new_password" label={t.newPassword} error={errors.new_password?.message}>
        <PasswordInput autoComplete="new-password" disabled={isSubmitting} {...register("new_password")} />
      </Field>
      <PasswordRules value={watch("new_password")} />

      <Field name="confirm" label={t.confirmPassword} error={errors.confirm?.message}>
        <PasswordInput autoComplete="new-password" disabled={isSubmitting} {...register("confirm")} />
      </Field>

      <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting}>
        {isSubmitting ? id.security.submitting : id.security.submit}
      </Button>
    </form>
  );
}
