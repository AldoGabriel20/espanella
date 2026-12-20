"use client";

import * as React from "react";
import Link from "next/link";
import type { AdminSummary } from "@/types";

export default function AdminPage() {
  const [data, setData] = React.useState<AdminSummary | null>(null);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    fetch("/api/admin/summary")
      .then(async (r) => {
        if (!r.ok) throw new Error("Could not load the dashboard.");
        return r.json();
      })
      .then((body) => setData(body.data))
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p>Loading dashboard…</p>;

  const cards = [
    { label: "Overdue", value: data.orders.overdue, href: "/admin/orders?tag=overdue" },
    { label: "Pack today", value: data.orders.due_today, href: "/admin/orders?tag=today" },
    { label: "Due soon", value: data.orders.due_soon, href: "/admin/orders?tag=due_soon" },
    { label: "New orders", value: data.orders.pending, href: "/admin/orders?status=pending" },
  ];

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl">Dashboard</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="rounded-md border p-4">
            <p className="text-sm text-muted-foreground">{c.label}</p>
            <p className="text-3xl tabular-nums">{c.value}</p>
          </Link>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <section>
          <h2 className="mb-2 font-medium">Sales by hamper</h2>
          <ul className="space-y-2">
            {data.sales.map((s) => (
              <li key={s.product_id}>
                {s.name} {s.sold}/{s.quota} ({s.percent.toFixed(0)}%)
              </li>
            ))}
          </ul>
        </section>
        <section className="space-y-2">
          <h2 className="font-medium">Needs attention</h2>
          <Link href="/admin/stock" className="block underline">
            {data.low_stock.finished} finished items low stock
          </Link>
          <Link href="/admin/stock" className="block underline">
            {data.low_stock.raw} raw items low stock
          </Link>
          <Link href="/admin/imports" className="block underline">
            {data.awaiting_settlement_orders} orders await settlement
          </Link>
          <Link href="/admin/custom-requests" className="block underline">
            {data.custom_requests_waiting} custom requests waiting
          </Link>
          <Link href="/admin/tasks" className="block underline">
            {data.my_tasks_open} open tasks
          </Link>
        </section>
      </div>
    </div>
  );
}
