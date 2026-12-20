"use client";

import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { id } from "@/content/id";

export default function AuthError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <EmptyState
      icon={AlertCircle}
      title={id.auth.errors.boundaryTitle}
      description={id.auth.errors.boundaryText}
      action={
        <Button onClick={reset} variant="outline">
          {id.auth.errors.retry}
        </Button>
      }
    />
  );
}
