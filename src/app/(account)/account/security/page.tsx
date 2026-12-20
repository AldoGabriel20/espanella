import type { Metadata } from "next";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";
import { PageHeader } from "@/components/ui/page-header";
import { id } from "@/content/id";

export const metadata: Metadata = {
  title: id.security.metaTitle,
};

export default function SecurityPage() {
  return (
    <div className="max-w-md space-y-6">
      <PageHeader title={id.security.title} description={id.security.subtitle} />
      <ChangePasswordForm />
    </div>
  );
}
