import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { landingFor } from "@/features/auth/redirect";
import { id } from "@/content/id";
import { APP_NAME } from "@/lib/utils/app-config";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Already authenticated — skip the auth flow
  const user = await getSession();
  if (user) {
    redirect(landingFor(user.role));
  }

  return (
    <div lang="id" className="min-h-screen grid lg:grid-cols-2 bg-background">
      <main className="flex flex-col items-center justify-center gap-8 p-6 sm:p-12">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/hachiandlota.png" alt="" width={36} height={36} className="rounded-md object-contain" />
          <span className="font-display font-semibold text-xl tracking-wide">{APP_NAME}</span>
        </Link>
        <div className="w-full max-w-sm rounded-lg border bg-card p-6 shadow-sm sm:p-8">{children}</div>
      </main>

      {/* Soft image panel, from 1024 px */}
      <aside className="hidden lg:flex flex-col items-center justify-center gap-6 bg-forest-light p-12 text-center">
        <Image
          src="/hachiandlota.png"
          alt=""
          width={160}
          height={160}
          className="rounded-lg object-contain opacity-90"
          priority
        />
        <p className="font-display max-w-xs text-2xl font-light leading-snug text-forest text-balance">
          {id.tagline}
        </p>
      </aside>
    </div>
  );
}
