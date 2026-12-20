import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { id } from "@/content/id";

export const metadata: Metadata = {
  title: id.auth.register.metaTitle,
};

export default function RegisterPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {id.auth.register.title}
        </h1>
        <p className="text-sm text-muted-foreground">{id.auth.register.subtitle}</p>
      </div>

      <RegisterForm />
    </div>
  );
}
