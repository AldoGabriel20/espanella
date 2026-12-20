"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { thisMonth } from "@/features/finance/period";

type Summary = {
  income: { net_total: number; awaiting_settlement: { orders: number; gross: number } };
  expenses: { capital: number; operational: number; total: number };
  profit: number;
};

export default function FinancePage() {
  const initial = thisMonth();
  const [from, setFrom] = React.useState(initial.from);
  const [to, setTo] = React.useState(initial.to);
  const [summary, setSummary] = React.useState<Summary | null>(null);
  const [categories, setCategories] = React.useState<{ id: string; name: string; type: string }[]>([]);
  const [error, setError] = React.useState("");

  const load = React.useCallback(() => {
    fetch(`/api/admin/finance/summary?from=${from}&to=${to}`)
      .then((r) => r.json())
      .then((body) => setSummary(body.data))
      .catch(() => setError("Could not load summary."));
  }, [from, to]);

  React.useEffect(() => {
    load();
    fetch("/api/admin/expense-categories")
      .then((r) => r.json())
      .then((body) => setCategories(body.data ?? []));
  }, [load]);

  async function addExpense(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const category = categories.find((c) => c.id === form.get("category_id"));
    const res = await fetch("/api/admin/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expense_date: form.get("expense_date"),
        type: category?.type,
        category_id: form.get("category_id"),
        description: form.get("description"),
        quantity: form.get("quantity") ? Number(form.get("quantity")) : undefined,
        item_id: form.get("item_id") || undefined,
        total_amount: Number(form.get("total_amount")),
        add_to_stock: form.get("add_to_stock") === "on",
      }),
    });
    if (!res.ok) setError("Could not save expense.");
    else load();
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl">Finance</h1>
      {error && <p role="alert">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <label>
          From
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          To
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      {summary && (
        <>
          <div className="grid gap-3 md:grid-cols-4">
            <Kpi label="Net income" value={summary.income.net_total} />
            <Kpi label="Capital" value={summary.expenses.capital} />
            <Kpi label="Operational" value={summary.expenses.operational} />
            <Kpi label="Profit" value={summary.profit} />
          </div>
          <div aria-hidden="true" className="flex h-24 items-end gap-2">
            {[summary.income.net_total, summary.expenses.capital, summary.expenses.operational, summary.profit].map((n, i) => (
              <div key={i} className="w-10 bg-primary" style={{ height: `${Math.min(96, Math.abs(n) / 10000)}px`, opacity: 0.4 + i * 0.15 }} />
            ))}
          </div>
          <table className="w-full text-sm">
            <caption>Period totals</caption>
            <tbody>
              <tr><th scope="row">Net income</th><td>{summary.income.net_total}</td></tr>
              <tr><th scope="row">Capital</th><td>{summary.expenses.capital}</td></tr>
              <tr><th scope="row">Operational</th><td>{summary.expenses.operational}</td></tr>
              <tr><th scope="row">Profit</th><td>{summary.profit}</td></tr>
              <tr><th scope="row">Awaiting settlement</th><td>{summary.income.awaiting_settlement.orders} orders, {summary.income.awaiting_settlement.gross}</td></tr>
            </tbody>
          </table>
        </>
      )}
      <form onSubmit={addExpense} className="grid max-w-xl gap-2">
        <h2 className="font-display text-xl">Add expense</h2>
        <Input name="expense_date" type="date" required defaultValue={from} />
        <select name="category_id" required className="h-10 rounded-md border px-3">
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <Input name="description" required placeholder="Description" />
        <Input name="item_id" placeholder="Item ID for a purchase" />
        <Input name="quantity" type="number" placeholder="Quantity" />
        <Input name="total_amount" type="number" required placeholder="Total" />
        <label className="flex gap-2"><input type="checkbox" name="add_to_stock" /> Add to stock</label>
        <Button type="submit">Save expense</Button>
      </form>
      <div className="flex gap-3">
        <a className="underline" href={`/api/admin/finance/export?format=xlsx&from=${from}&to=${to}`}>Export XLSX</a>
        <a className="underline" href={`/api/admin/finance/export?format=pdf&from=${from}&to=${to}`}>Export PDF</a>
      </div>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border p-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold">{value}</p>
    </div>
  );
}
