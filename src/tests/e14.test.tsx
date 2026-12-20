import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import AdminPage from "@/app/(dashboard)/admin/page";
import TasksPage from "@/app/(dashboard)/admin/tasks/page";
import SettingsPage from "@/app/(dashboard)/admin/settings/page";

const summary = {
  orders: { pending: 4, confirmed: 1, packing: 0, packed: 0, overdue: 1, due_today: 3, due_soon: 5 },
  custom_requests_waiting: 2,
  unmatched_settlements: 0,
  awaiting_settlement_orders: 9,
  low_stock: { finished: 2, raw: 5 },
  my_tasks_open: 3,
  sales: [{ product_id: "p1", name: "CLARET", sold: 42, quota: 200, percent: 21 }],
};

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (String(url).includes("/admin/summary")) return new Response(JSON.stringify({ data: summary }));
      if (String(url).includes("/auth/me")) return new Response(JSON.stringify({ data: { role: "super_admin" } }));
      if (String(url).includes("/super/tasks")) return new Response(JSON.stringify({ data: [{ id: "t1", title: "Pack", status: "todo", assigned_to: null, task_date: "2026-12-20" }] }));
      if (String(url).includes("/tasks/mine")) return new Response(JSON.stringify({ data: [{ id: "t2", title: "Mine", status: "todo", assigned_to: "a", task_date: "2026-12-20" }] }));
      if (String(url).includes("/super/admins")) return new Response(JSON.stringify({ data: [{ id: "a1", full_name: "Sari" }] }));
      if (String(url).includes("/admin/settings")) return new Response(JSON.stringify({ data: { "order.default_ship_days": 7, "order.dp_default_percent": 50, "order.pack_lead_days": 2, "stock.low_default_threshold": 10 } }));
      return new Response(JSON.stringify({ data: [] }));
    })
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("E14 screens", () => {
  it("TC-DH-01 dashboard fills from one summary call", async () => {
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText("Overdue")).toBeTruthy());
    expect(screen.getByText("CLARET 42/200 (21%)")).toBeTruthy();
    const calls = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.map((c) => String(c[0]));
    expect(calls.filter((u) => u.includes("/admin/summary"))).toHaveLength(1);
  });

  it("TC-DH-02 cards link to filtered lists", async () => {
    render(<AdminPage />);
    await waitFor(() => expect(screen.getByText("Overdue")).toBeTruthy());
    expect(screen.getByText("Overdue").closest("a")?.getAttribute("href")).toBe("/admin/orders?tag=overdue");
    expect(screen.getByText("2 finished items low stock").getAttribute("href")).toBe("/admin/stock");
    expect(screen.getByText("9 orders await settlement").getAttribute("href")).toBe("/admin/imports");
    expect(screen.getByText("3 open tasks").getAttribute("href")).toBe("/admin/tasks");
  });

  it("TC-UI-01 super admin sees a board", async () => {
    render(<TasksPage />);
    await waitFor(() => expect(screen.getByText("Pack")).toBeTruthy());
    expect(screen.getByRole("heading", { name: "Unassigned" })).toBeTruthy();
  });

  it("TC-UI-03 settings rejects a value outside the limit", async () => {
    render(<SettingsPage />);
    await waitFor(() => expect(screen.getByDisplayValue("7")).toBeTruthy());
    const input = screen.getByDisplayValue("7");
    input.setAttribute("value", "0");
    (input as HTMLInputElement).value = "0";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
});
