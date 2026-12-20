import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import { id } from "@/content/id";

export const metadata: Metadata = {
  title: id.auth.login.metaTitle,
};

export default function LoginPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {id.auth.login.title}
        </h1>
        <p className="text-sm text-muted-foreground">{id.auth.login.subtitle}</p>
      </div>

      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
