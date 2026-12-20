import { Leaf, Percent, Sparkles } from "lucide-react";
import { id } from "@/content/id";
import { cn } from "@/lib/utils";

const TAGS = {
  featured: { icon: Sparkles, className: "bg-gold-light text-gold-text" },
  new: { icon: Leaf, className: "bg-success/[0.12] text-success" },
  // 8% tint, not 12%: accent on a 12% wash is 4.4:1, under the 4.5:1 text minimum.
  sale: { icon: Percent, className: "bg-accent/[0.08] text-accent" },
} as const;

export type TagName = keyof typeof TAGS;

export const isTagName = (v: string): v is TagName => v in TAGS;

/** Product tag: an icon and a word, never color alone (file 06 section 3.2). */
export function Tag({ name, className }: { name: TagName; className?: string }) {
  const { icon: Icon, className: tone } = TAGS[name];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tone, className)}>
      <Icon className="h-3 w-3" aria-hidden />
      {id.ui.tags[name]}
    </span>
  );
}
