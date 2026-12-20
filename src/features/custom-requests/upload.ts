export type Presign = { path: string; upload_url: string; headers: Record<string, string> };

/** Presign, then PUT the file. `onProgress` gets 0 to 100. */
export async function uploadReference(file: File, onProgress: (pct: number) => void): Promise<string> {
  const res = await fetch("/api/custom-requests/uploads/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename: file.name, mime_type: file.type, size_bytes: file.size }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error?.message ?? "Upload failed");
  const signed = body.data as Presign;
  await putWithProgress(signed.upload_url, file, signed.headers, onProgress);
  return signed.path;
}

function putWithProgress(url: string, file: File, headers: Record<string, string>, onProgress: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers ?? {})) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error("Upload failed")));
    xhr.onerror = () => reject(new Error("Upload failed"));
    xhr.send(file);
  });
}
