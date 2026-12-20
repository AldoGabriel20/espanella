import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        outline: "text-foreground",
        gold:
          "border-transparent bg-gold-light text-gold-text hover:bg-gold-light/80",
        brick:
          "border-transparent bg-brick-light text-brick hover:bg-brick-light/80",
        forest:
          "border-transparent bg-forest-light text-forest hover:bg-forest-light/80",
        success: "border-transparent bg-success/[0.12] text-success",
        warning: "border-transparent bg-warning/[0.12] text-warning",
        info: "border-transparent bg-info/[0.12] text-info",
        accent: "border-transparent bg-accent/[0.12] text-accent",
        cream:
          "border-transparent bg-cream text-cream-foreground hover:bg-cream/80",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
