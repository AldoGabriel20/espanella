import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <EmptyState
        icon={FileQuestion}
        title="Page not found"
        description="That URL does not exist. Check the address or go back home."
        action={
          <Button asChild variant="outline">
            <Link href="/">Go home</Link>
          </Button>
        }
      />
    </div>
  );
}
