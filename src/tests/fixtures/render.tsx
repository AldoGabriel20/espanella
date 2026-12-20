import * as React from "react";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/** Render with a fresh query client that does not retry or keep cache. */
export function renderWithClient(ui: React.ReactElement, userOptions: Parameters<typeof userEvent.setup>[0] = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  const user = userEvent.setup(userOptions);
  render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return { user, client };
}
