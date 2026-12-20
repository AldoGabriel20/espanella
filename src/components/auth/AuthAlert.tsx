import { Alert } from "@/components/ui/alert";
import { id } from "@/content/id";

/** Error box with the request ID in small text for support (file 06 section 4). */
export function AuthAlert({ message, requestId }: { message: string; requestId?: string }) {
  return (
    <Alert variant="destructive">
      <p className="text-sm">{message}</p>
      {requestId && (
        <p className="mt-1 text-xs opacity-80">
          {id.auth.errors.requestId}: <span className="font-mono">{requestId}</span>
        </p>
      )}
    </Alert>
  );
}
