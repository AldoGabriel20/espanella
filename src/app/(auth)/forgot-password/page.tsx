import type { Metadata } from "next";
import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { id } from "@/content/id";

export const metadata: Metadata = {
  title: id.auth.forgot.metaTitle,
};

export default function ForgotPasswordPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {id.auth.forgot.title}
        </h1>
        <p className="text-sm text-muted-foreground">{id.auth.forgot.subtitle}</p>
      </div>

      <ForgotPasswordForm />

      <p className="text-center text-sm text-muted-foreground">
        {id.auth.forgot.remember}{" "}
        <Link href="/login" className="text-forest hover:underline font-medium">
          {id.auth.forgot.signIn}
        </Link>
      </p>
    </div>
  );
}
