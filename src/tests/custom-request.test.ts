import { describe, expect, it, vi, afterEach } from "vitest";
import { assertFinished } from "@/features/custom-requests/components";
import { uploadReference } from "@/features/custom-requests/upload";

describe("custom requests", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("TC-UI-02 rejects a raw component", () => {
    const items = [
      { id: "f1", name: "Linen Spray", kind: "finished" },
      { id: "r1", name: "Glass bottle", kind: "raw" },
    ];
    expect(assertFinished(items, "f1")).toBeNull();
    expect(assertFinished(items, "r1")).toBe("Components must be finished items.");
  });

  it("TC-UI-01 reports upload progress", async () => {
    const seen: number[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ data: { path: "custom/2026/12/a.jpg", upload_url: "https://upload.example/a", headers: { "Content-Type": "image/jpeg" } } }),
      })),
    );
    class FakeXHR {
      upload = { onprogress: null as ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null };
      status = 200;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      open() {}
      setRequestHeader() {}
      send() {
        this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 });
        this.upload.onprogress?.({ lengthComputable: true, loaded: 100, total: 100 });
        this.onload?.();
      }
    }
    vi.stubGlobal("XMLHttpRequest", FakeXHR);
    const path = await uploadReference(new File(["abc"], "a.jpg", { type: "image/jpeg" }), (n) => seen.push(n));
    expect(path).toBe("custom/2026/12/a.jpg");
    expect(seen).toEqual([50, 100]);
  });
});
