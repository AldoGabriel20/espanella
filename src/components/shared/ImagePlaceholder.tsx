import * as React from "react";
import { id } from "@/content/id";
import { cn } from "@/lib/utils";

type Props = {
  /** Product name. It is the accessible label and gives the monogram. */
  name: string;
  type?: "hamper" | "single";
  className?: string;
};

/**
 * Branded placeholder for a product without a photo (file 06 section 8).
 * An SVG sized by its container: soft gradient, a faint monogram, a faint
 * wordmark, and a pattern per type. No network request. Tokens only, so the
 * dark theme needs nothing extra.
 */
export function ImagePlaceholder({ name, type = "hamper", className }: Props) {
  const gid = React.useId();
  const initial = (name.trim()[0] ?? "H").toUpperCase();
  return (
    <svg
      role="img"
      aria-label={name}
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid slice"
      className={cn("h-full w-full", className)}
      data-type={type}
    >
      <defs>
        <linearGradient id={`${gid}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style={{ stopColor: "hsl(var(--ph-from))" }} />
          <stop offset="1" style={{ stopColor: "hsl(var(--ph-to))" }} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#${gid}-g)`} />
      {type === "hamper" ? (
        <g data-pattern="ribbon" style={{ fill: "hsl(var(--primary))", opacity: 0.08 }}>
          <rect x="46" y="0" width="8" height="100" />
          <rect x="0" y="46" width="100" height="8" />
        </g>
      ) : (
        <g data-pattern="dots" style={{ fill: "hsl(var(--primary))", opacity: 0.1 }}>
          {[15, 38, 62, 85].flatMap((x) => [15, 38, 62, 85].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2" />))}
        </g>
      )}
      <text x="50" y="62" textAnchor="middle" fontSize="44" className="font-display" style={{ fill: "hsl(var(--primary))", opacity: 0.18 }}>
        {initial}
      </text>
      <text x="50" y="90" textAnchor="middle" fontSize="7" fontStyle="italic" className="font-display" style={{ fill: "hsl(var(--primary))", opacity: 0.12 }}>
        Hachi &amp; Lota
      </text>
    </svg>
  );
}

type BannerProps = { headline?: string; children?: React.ReactNode; className?: string };

/** Wide placeholder for the hero when there are no banners: gradient, wordmark, headline and a slot for a button. */
export function BannerPlaceholder({ headline = id.ui.placeholderHeadline, children, className }: BannerProps) {
  return (
    <div
      className={cn("relative flex min-h-[320px] w-full items-center justify-center overflow-hidden", className)}
      style={{ backgroundImage: "linear-gradient(135deg, hsl(var(--ph-from)), hsl(var(--ph-to)))" }}
    >
      <span aria-hidden className="font-display absolute bottom-4 right-6 text-4xl italic text-primary/[0.12]">
        Hachi &amp; Lota
      </span>
      <div className="relative mx-auto max-w-xl space-y-6 px-6 text-center">
        <p className="font-display text-4xl font-medium leading-tight text-foreground text-balance sm:text-5xl">{headline}</p>
        {children}
      </div>
    </div>
  );
}
