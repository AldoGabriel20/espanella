"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { uploadReference } from "@/features/custom-requests/upload";

export default function CustomRequestForm() {
  const router = useRouter();
  const [error, setError] = React.useState("");
  const [progress, setProgress] = React.useState<number | null>(null);
  const [paths, setPaths] = React.useState<string[]>([]);
  const [pending, setPending] = React.useState(false);

  async function onFiles(files: FileList | null) {
    if (!files) return;
    setError("");
    const next = [...paths];
    for (const file of Array.from(files).slice(0, 5 - next.length)) {
      setProgress(0);
      try {
        next.push(await uploadReference(file, setProgress));
      } catch (e) {
        setError(e instanceof Error ? e.message : "Upload failed");
      }
    }
    setPaths(next);
    setProgress(null);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/custom-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.get("title"),
        description: form.get("description"),
        quantity: Number(form.get("quantity")),
        budget: form.get("budget") ? Number(form.get("budget")) : undefined,
        desired_date: form.get("desired_date") || undefined,
        attachments: paths.map((path) => ({ path })),
      }),
    });
    const body = await res.json().catch(() => null);
    if (res.status === 401) {
      router.push("/login?next=/custom-request");
      return;
    }
    if (!res.ok) {
      setError(body?.error?.message ?? "Permintaan gagal.");
      setPending(false);
      return;
    }
    router.push(`/custom-request/${body.data.id}`);
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-xl space-y-4 px-4 py-10">
      <h1 className="font-display text-3xl">Ceritakan hamper yang Anda bayangkan</h1>
      <label className="block">
        Judul
        <Input name="title" required minLength={3} maxLength={120} />
      </label>
      <label className="block">
        Isi yang diinginkan
        <textarea name="description" required minLength={10} maxLength={2000} className="mt-1 min-h-28 w-full rounded-md border px-3 py-2" />
      </label>
      <label className="block">
        Jumlah
        <Input name="quantity" type="number" min={1} max={10000} defaultValue={1} required />
      </label>
      <label className="block">
        Anggaran (opsional)
        <Input name="budget" type="number" min={0} />
      </label>
      <label className="block">
        Tanggal diinginkan
        <Input name="desired_date" type="date" />
      </label>
      <label className="block">
        Foto referensi
        <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(e) => onFiles(e.target.files)} />
      </label>
      {progress !== null && (
        <p role="status" aria-live="polite">
          Mengunggah {progress}%
        </p>
      )}
      <p className="text-sm text-muted-foreground">{paths.length} foto terunggah</p>
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={pending}>
        Kirim permintaan
      </Button>
      <p className="text-sm text-muted-foreground">Kami membalas dalam 1 hari kerja.</p>
    </form>
  );
}
