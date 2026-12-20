import { vi } from "vitest";

/** A stand-in for XMLHttpRequest that records the call and finishes on the next tick. */
export class FakeXHR {
  static instances: FakeXHR[] = [];
  static nextStatus = 200;
  static fail = false;
  /** When true the request waits until a test calls `complete()`. */
  static hold = false;

  method = "";
  url = "";
  headers: Record<string, string> = {};
  body: unknown;
  status = 0;
  upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor() {
    FakeXHR.instances.push(this);
  }
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }
  setRequestHeader(k: string, v: string) {
    this.headers[k] = v;
  }
  send(body: unknown) {
    this.body = body;
    if (!FakeXHR.hold) setTimeout(() => this.complete(), 0);
  }
  /** Report 50 percent, then finish with the configured outcome. */
  complete() {
    this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 });
    if (FakeXHR.fail) return this.onerror?.();
    this.status = FakeXHR.nextStatus;
    this.onload?.();
  }

  static install() {
    FakeXHR.instances = [];
    FakeXHR.nextStatus = 200;
    FakeXHR.fail = false;
    FakeXHR.hold = false;
    vi.stubGlobal("XMLHttpRequest", FakeXHR);
  }
}

/** A file with a chosen size, without allocating the bytes. */
export function fakeFile(name: string, type: string, size = 1024): File {
  const f = new File([new Uint8Array(Math.min(size, 16))], name, { type });
  Object.defineProperty(f, "size", { value: size });
  return f;
}
