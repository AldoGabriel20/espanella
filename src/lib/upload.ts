import { en } from "@/content/en";

// Limits from file 04 section 8.2. The server checks them again.
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 30 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const VIDEO_TYPES = ["video/mp4"];

/** A failed browser-to-storage upload. The message is safe to show. */
export class UploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadError";
  }
}

export type FileCheck = { ok: true; kind: "image" | "video" } | { ok: false; message: string };

/** Client-side check before presign. `allowVideo` is false for banners. */
export function checkFile(file: { type: string; size: number }, opts: { allowVideo: boolean }): FileCheck {
  const t = en.upload;
  const isImage = IMAGE_TYPES.includes(file.type);
  const isVideo = opts.allowVideo && VIDEO_TYPES.includes(file.type);
  if (!isImage && !isVideo) return { ok: false, message: opts.allowVideo ? t.badTypeVideo : t.badType };
  if (file.size <= 0) return { ok: false, message: t.empty };
  if (isImage && file.size > MAX_IMAGE_BYTES) return { ok: false, message: t.imageTooBig };
  if (isVideo && file.size > MAX_VIDEO_BYTES) return { ok: false, message: t.videoTooBig };
  return { ok: true, kind: isImage ? "image" : "video" };
}

/** PUT a file to a presigned URL. XHR, because fetch has no upload progress. */
export function uploadFile(
  url: string,
  headers: Record<string, string>,
  file: Blob,
  onProgress?: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new UploadError(en.upload.putFailed));
      }
    };
    xhr.onerror = () => reject(new UploadError(en.upload.putFailed));
    xhr.send(file);
  });
}

/** Pixel size of an image file, or null (video, broken file, or no browser support). */
export async function readImageSize(file: File): Promise<{ width: number; height: number } | null> {
  if (!IMAGE_TYPES.includes(file.type) || typeof createImageBitmap !== "function") return null;
  try {
    const bmp = await createImageBitmap(file);
    const size = { width: bmp.width, height: bmp.height };
    bmp.close?.();
    return size;
  } catch {
    return null;
  }
}
