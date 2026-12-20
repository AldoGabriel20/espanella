"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { AuthAlert } from "@/components/auth/AuthAlert";
import { Field } from "@/components/auth/Field";
import { id } from "@/content/id";
import { failureMessage, postJson } from "@/features/auth/api";
import { forgotSchema, type ForgotValues } from "@/features/auth/schemas";

const t = id.auth;

export function ForgotPasswordForm() {
  const [error, setError] = React.useState<{ message: string; requestId?: string } | null>(null);
  const [success, setSuccess] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotValues) {
    setError(null);
    const r = await postJson("/api/auth/forgot-password", values);
    if (!r.ok) {
      setError({ message: failureMessage(r), requestId: r.requestId });
      return;
    }
    setSuccess(true);
  }

  if (success) {
    return (
      <Alert variant="success">
        <p className="text-sm">{t.forgot.sent}</p>
      </Alert>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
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

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? t.forgot.submitting : t.forgot.submit}
      </Button>
    </form>
  );
}
