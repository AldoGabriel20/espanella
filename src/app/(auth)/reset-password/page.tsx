import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { id } from "@/content/id";

export const metadata: Metadata = {
  title: id.auth.reset.metaTitle,
};

export default function ResetPasswordPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {id.auth.reset.title}
        </h1>
        <p className="text-sm text-muted-foreground">{id.auth.reset.subtitle}</p>
      </div>

      <Suspense>
        <ResetPasswordForm />
      </Suspense>

      <p className="text-center text-sm text-muted-foreground">
        {id.auth.reset.back}{" "}
        <Link href="/login" className="text-forest hover:underline font-medium">
          {id.auth.reset.signIn}
        </Link>
      </p>
    </div>
  );
}
