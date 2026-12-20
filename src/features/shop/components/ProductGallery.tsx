"use client";

import * as React from "react";
import Image from "next/image";
import { Play } from "lucide-react";
import { ImagePlaceholder } from "@/components/shared/ImagePlaceholder";
import { id } from "@/content/id";
import { cn } from "@/lib/utils";
import type { PublicImage } from "../schemas";

type Media = PublicImage & { kind: "image" | "video" };
type Props = { name: string; type: "hamper" | "single"; images: PublicImage[]; videos: PublicImage[] };

/** Images in API order, then videos. Thumbnails are buttons. Left and Right move between items. */
export function ProductGallery({ name, type, images, videos }: Props) {
  const media: Media[] = [...images.map((m) => ({ ...m, kind: "image" as const })), ...videos.map((m) => ({ ...m, kind: "video" as const }))];
  const [at, setAt] = React.useState(0);
  const thumbs = React.useRef<(HTMLButtonElement | null)[]>([]);

  if (media.length === 0) {
    return (
      <div className="aspect-square overflow-hidden rounded-xl bg-muted">
        <ImagePlaceholder name={name} type={type} />
      </div>
    );
  }

  const current = media[at];
  const move = (to: number) => {
    const next = Math.min(media.length - 1, Math.max(0, to));
    setAt(next);
    thumbs.current[next]?.focus();
  };

  return (
    <div
      role="group"
      aria-roledescription="galeri"
      aria-label={id.pdp.gallery}
      className="space-y-3"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") move(at + 1);
        else if (e.key === "ArrowLeft") move(at - 1);
        else return;
        e.preventDefault();
      }}
    >
      <div className="group relative aspect-square overflow-hidden rounded-xl bg-muted">
        {current.kind === "video" ? (
          // key resets the player when the selection changes
          <video key={current.url} src={current.url} controls playsInline preload="metadata" aria-label={current.alt || name} className="h-full w-full object-contain" />
        ) : (
          <Image
            key={current.url}
            src={current.url}
            alt={current.alt || name}
            fill
            priority={at === 0}
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover transition-transform duration-300 lg:cursor-zoom-in lg:group-hover:scale-125"
          />
        )}
      </div>
      {media.length > 1 && (
        <>
          <ul className="flex gap-2 overflow-x-auto pb-1">
            {media.map((m, i) => (
              <li key={`${m.kind}-${m.url}`} className="shrink-0">
                <button
                  type="button"
                  ref={(el) => {
                    thumbs.current[i] = el;
                  }}
                  aria-label={id.pdp.thumb(i + 1)}
                  aria-current={i === at ? "true" : undefined}
                  onClick={() => setAt(i)}
                  className={cn(
                    "relative h-16 w-16 overflow-hidden rounded-md border-2 bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    i === at ? "border-primary" : "border-transparent"
                  )}
                >
                  {m.kind === "image" ? (
                    <Image src={m.url} alt="" fill sizes="64px" className="object-cover" />
                  ) : (
                    <span className="flex h-full w-full flex-col items-center justify-center text-xs text-muted-foreground">
                      <Play className="h-5 w-5" aria-hidden />
                      {id.pdp.playVideo}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <p role="status" className="sr-only">
            {id.pdp.position(at + 1, media.length)}
          </p>
        </>
      )}
    </div>
  );
}
