import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "primary" | "success" | "warning" | "danger" | "info";
}

export function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        variant === "default" && "bg-surface-tertiary text-text-secondary",
        variant === "primary" && "bg-primary/10 text-primary",
        variant === "success" && "bg-secondary/10 text-secondary",
        variant === "warning" && "bg-accent/20 text-accent-dark",
        variant === "danger" && "bg-danger/10 text-danger",
        variant === "info" && "bg-info/10 text-info",
        className
      )}
      {...props}
    />
  );
}
