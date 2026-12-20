"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { id } from "@/content/id";
import { cn } from "@/lib/utils";
import type { PublicBanner } from "../schemas";
import { SLIDE_MS, initialSlider, isAutoplaying, sliderReducer } from "../slider";

/** A path on this site or an https link. Anything else gets no button. */
const safeCta = (url: string | null) => (url && ((url.startsWith("/") && !url.startsWith("//")) || url.startsWith("https://")) ? url : null);

export function HeroSlider({ banners }: { banners: PublicBanner[] }) {
  const [s, dispatch] = React.useReducer(sliderReducer, banners.length, initialSlider);
  const multiple = banners.length > 1;

  React.useEffect(() => dispatch({ type: "count", count: banners.length }), [banners.length]);

  // Reduced motion: no autoplay and no slide animation (the global CSS removes transitions).
  React.useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    dispatch({ type: "reduced", on: mq.matches });
    const onChange = () => dispatch({ type: "reduced", on: mq.matches });
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const auto = isAutoplaying(s);
  React.useEffect(() => {
    if (!auto) return;
    const timer = setTimeout(() => dispatch({ type: "next" }), SLIDE_MS);
    return () => clearTimeout(timer);
  }, [auto, s.index]);

  const onDotKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") dispatch({ type: "next" });
    else if (e.key === "ArrowLeft") dispatch({ type: "prev" });
    else return;
    e.preventDefault();
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label={id.landing.heroRegion}
      className="relative overflow-hidden"
      onMouseEnter={() => dispatch({ type: "hover", on: true })}
      onMouseLeave={() => dispatch({ type: "hover", on: false })}
      onFocus={() => dispatch({ type: "focus", on: true })}
      onBlur={() => dispatch({ type: "focus", on: false })}
      onTouchStart={() => dispatch({ type: "touch", on: true })}
      onTouchEnd={() => dispatch({ type: "touch", on: false })}
    >
      <div className="relative min-h-[70dvh] sm:min-h-[60dvh] lg:min-h-[520px]">
        {banners.map((b, i) => {
          const current = i === s.index;
          const cta = safeCta(b.cta_url);
          return (
            <div
              key={b.id}
              role="group"
              aria-roledescription="slide"
              aria-label={id.landing.slide(i + 1, banners.length)}
              aria-hidden={!current}
              data-slide={i}
              className={cn(
                "absolute inset-0 flex items-end bg-forest transition-opacity duration-[600ms] ease-in-out",
                current ? "opacity-100" : "pointer-events-none opacity-0"
              )}
            >
              {b.image_url && <Image src={b.image_url} alt="" fill sizes="100vw" priority={i === 0} className="object-cover" />}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/40 to-transparent" />
              <div className="container relative z-10 space-y-3 pb-24 text-white sm:pb-20">
                {b.subtitle && <p className="text-sm font-medium uppercase tracking-widest">{b.subtitle}</p>}
                <h2 className="font-display max-w-2xl text-balance text-4xl font-medium leading-tight text-white sm:text-6xl">{b.title}</h2>
                {cta && b.cta_label && (
                  <Button asChild pill size="lg" variant="secondary" tabIndex={current ? 0 : -1}>
                    {cta.startsWith("/") ? <Link href={cta}>{b.cta_label}</Link> : <a href={cta} rel="noopener noreferrer">{b.cta_label}</a>}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {multiple && (
        <div className="absolute inset-x-0 bottom-4 z-10 flex items-center justify-center gap-2">
          <Button type="button" variant="secondary" size="icon" className="h-11 w-11 rounded-full" aria-label={id.landing.prev} onClick={() => dispatch({ type: "prev" })}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-1" role="group" aria-label={id.landing.heroRegion} onKeyDown={onDotKey}>
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                aria-label={id.landing.goTo(i + 1)}
                aria-current={i === s.index ? "true" : undefined}
                onClick={() => dispatch({ type: "goto", index: i })}
                className="flex h-11 w-7 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className={cn("h-2.5 rounded-full bg-white transition-all", i === s.index ? "w-6" : "w-2.5 opacity-60")} />
              </button>
            ))}
          </div>
          <Button type="button" variant="secondary" size="icon" className="h-11 w-11 rounded-full" aria-label={id.landing.next} onClick={() => dispatch({ type: "next" })}>
            <ChevronRight className="h-5 w-5" />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className="h-11 w-11 rounded-full"
            aria-label={s.playing ? id.landing.pause : id.landing.play}
            aria-pressed={!s.playing}
            onClick={() => dispatch({ type: "toggle" })}
          >
            {s.playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          </Button>
        </div>
      )}

      <div role="status" aria-live={auto ? "off" : "polite"} className="sr-only">
        {id.landing.slide(s.index + 1, Math.max(banners.length, 1))}
      </div>
    </section>
  );
}
