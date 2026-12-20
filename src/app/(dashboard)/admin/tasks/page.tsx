"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";

type Task = { id: string; title: string; status: string; assigned_to: string | null; task_date: string };
type Admin = { id: string; full_name: string };

export default function TasksPage() {
  const [role, setRole] = React.useState("");
  const [date, setDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [tasks, setTasks] = React.useState<Task[]>([]);
  const [admins, setAdmins] = React.useState<Admin[]>([]);
  const [error, setError] = React.useState("");
  const superUser = role === "super" || role === "super_admin";

  const load = React.useCallback(() => {
    const path = superUser ? `/api/super/tasks?date=${date}` : `/api/tasks/mine?date=${date}`;
    fetch(path)
      .then((r) => r.json())
      .then((body) => setTasks(Array.isArray(body.data) ? body.data : []))
      .catch(() => setError("Could not load tasks."));
  }, [date, superUser]);

  React.useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((body) => setRole(body.data?.role ?? body.role ?? ""));
  }, []);

  React.useEffect(() => {
    if (!role) return;
    load();
    if (superUser) {
      fetch("/api/super/admins")
        .then((r) => r.json())
        .then((body) => setAdmins(body.data ?? []));
    }
  }, [role, load, superUser]);

  async function move(id: string, status: string) {
    await fetch(`/api/tasks/${id}/status`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) });
    load();
  }

  async function assign(id: string, assigned_to: string) {
    await fetch(`/api/super/tasks/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ assigned_to }) });
    load();
  }

  async function autoAssign() {
    if (!confirm("Share unassigned tasks for this date?")) return;
    await fetch("/api/super/tasks/auto-assign", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date }) });
    load();
  }

  if (error) return <p role="alert">{error}</p>;

  if (!superUser) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-3xl">My tasks</h1>
        <ul className="space-y-3">
          {tasks.map((t) => (
            <li key={t.id} className="rounded-md border p-3">
              <p>{t.title}</p>
              <div className="mt-2 flex gap-2">
                {["todo", "in_progress", "done"].map((s) => (
                  <Button key={s} type="button" className="min-h-11" onClick={() => move(t.id, s)}>
                    {s}
                  </Button>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const columns = [{ id: "", full_name: "Unassigned" }, ...admins];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl">Tasks</h1>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="min-h-11 rounded-md border px-2" />
        <Button type="button" onClick={autoAssign}>
          Auto assign
        </Button>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        {columns.map((col) => (
          <section key={col.id || "none"} className="rounded-md border p-3">
            <h2 className="mb-2 font-medium">{col.full_name}</h2>
            {tasks
              .filter((t) => (col.id ? t.assigned_to === col.id : !t.assigned_to))
              .map((t) => (
                <article
                  key={t.id}
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData("text/plain", t.id)}
                  className="mb-2 rounded border p-2"
                >
                  <p>{t.title}</p>
                  <select className="mt-2 min-h-11 w-full" value={t.assigned_to ?? ""} onChange={(e) => assign(t.id, e.target.value)}>
                    <option value="">Unassigned</option>
                    {admins.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.full_name}
                      </option>
                    ))}
                  </select>
                </article>
              ))}
            <div
              className="min-h-11"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => assign(e.dataTransfer.getData("text/plain"), col.id)}
            />
          </section>
        ))}
      </div>
    </div>
  );
}
