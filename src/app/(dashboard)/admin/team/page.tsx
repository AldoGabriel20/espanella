"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";

type Admin = { id: string; email: string; full_name: string; role: string; is_active: boolean; last_login_at: string | null };

export default function TeamPage() {
  const [rows, setRows] = React.useState<Admin[]>([]);
  const [email, setEmail] = React.useState("");
  const [name, setName] = React.useState("");
  const [error, setError] = React.useState("");

  const load = () =>
    fetch("/api/super/admins")
      .then((r) => r.json())
      .then((body) => setRows(body.data ?? []));

  React.useEffect(() => {
    load();
  }, []);

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/super/admins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, full_name: name, role: "admin" }),
    });
    if (!res.ok) {
      setError("Could not invite that admin.");
      return;
    }
    setEmail("");
    setName("");
    load();
  }

  async function patch(id: string, body: Record<string, unknown>) {
    await fetch(`/api/super/admins/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    load();
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Team</h1>
      {error && <p role="alert">{error}</p>}
      <form onSubmit={invite} className="flex flex-wrap gap-2">
        <input className="min-h-11 rounded-md border px-2" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="min-h-11 rounded-md border px-2" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit">Invite admin</Button>
      </form>
      <ul className="divide-y">
        {rows.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span>
              {a.full_name} · {a.email} · {a.role}
            </span>
            <label className="flex items-center gap-2">
              Active
              <input type="checkbox" checked={a.is_active} onChange={(e) => patch(a.id, { is_active: e.target.checked })} />
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
