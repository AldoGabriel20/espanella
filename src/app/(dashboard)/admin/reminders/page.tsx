"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";

type Job = { kind: string; enabled: boolean; schedule_mode: string; run_at: string; next_run_at: string | null };

export default function RemindersPage() {
  const [jobs, setJobs] = React.useState<Job[]>([]);
  const [preview, setPreview] = React.useState("");
  const [role, setRole] = React.useState("");
  const [logs, setLogs] = React.useState<{ kind: string; subject: string; status: string }[]>([]);

  React.useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((body) => setRole(body.data?.role ?? body.role ?? ""));
    fetch("/api/admin/reminders").then((r) => r.json()).then((body) => setJobs(body.data ?? []));
    fetch("/api/admin/reminders/logs").then((r) => r.json()).then((body) => setLogs(body.data ?? []));
  }, []);

  async function dryRun(kind: string) {
    const res = await fetch(`/api/admin/reminders/jobs/${kind}/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dry_run: true }),
    });
    const body = await res.json();
    setPreview(body.data?.text ?? "");
  }

  async function save(job: Job) {
    await fetch(`/api/admin/reminders/jobs/${job.kind}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: job.enabled, schedule_mode: job.schedule_mode, run_at: job.run_at.slice(0, 5), timezone: "Asia/Jakarta" }),
    });
  }

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Reminders</h1>
      {jobs.map((job) => (
        <section key={job.kind} className="rounded-lg border p-4">
          <h2 className="font-display text-xl">{job.kind}</h2>
          <p>Next run {job.next_run_at ?? "not set"}</p>
          <Button type="button" variant="outline" onClick={() => dryRun(job.kind)}>Preview email</Button>
          {role === "super_admin" && (
            <Button type="button" onClick={() => save(job)}>Save schedule</Button>
          )}
        </section>
      ))}
      {preview && <pre className="whitespace-pre-wrap rounded border p-3">{preview}</pre>}
      <h2 className="font-display text-xl">Log</h2>
      <ul>
        {logs.map((row, i) => (
          <li key={i}>{row.kind} · {row.subject} · {row.status}</li>
        ))}
      </ul>
    </div>
  );
}
