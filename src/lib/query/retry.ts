/** Retry 5xx and 429 only. Other 4xx are deterministic. Network errors have no status — retry those. */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  if (failureCount >= 2) return false;
  if (error instanceof Error && "status" in error) {
    const status = (error as { status: number }).status;
    return status === 429 || status >= 500;
  }
  return true;
}

export function retryDelay(attempt: number, error: unknown): number {
  const status =
    error instanceof Error && "status" in error
      ? (error as { status: number }).status
      : 0;
  const base = status === 429 ? 1500 : 1000;
  return Math.min(base * 2 ** attempt, 30_000);
}
