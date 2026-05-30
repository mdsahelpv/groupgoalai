"use client";

import { cn, getProgressEmoji } from "@/lib/utils";

interface ProgressBarProps {
  value: number;
  className?: string;
  showEmoji?: boolean;
  showPercent?: boolean;
  size?: "sm" | "default" | "lg";
}

export function ProgressBar({
  value,
  className,
  showEmoji = true,
  showPercent = true,
  size = "default",
}: ProgressBarProps) {
  const height = size === "sm" ? "h-1.5" : size === "lg" ? "h-4" : "h-2.5";

  return (
    <div className={cn("space-y-1", className)}>
      {(showEmoji || showPercent) && (
        <div className="flex items-center justify-between text-sm">
          {showEmoji && <span>{getProgressEmoji(value)}</span>}
          {showPercent && <span className="text-text-secondary">{Math.round(value * 100)}%</span>}
        </div>
      )}
      <div className={cn("w-full rounded-full bg-surface-tertiary", height)}>
        <div
          className={cn(
            "rounded-full transition-all duration-500 ease-out",
            height,
            value >= 1 ? "bg-secondary" :
            value >= 0.75 ? "bg-secondary" :
            value >= 0.5 ? "bg-accent" :
            value >= 0.25 ? "bg-info" : "bg-muted"
          )}
          style={{ width: `${Math.min(value * 100, 100)}%` }}
        />
      </div>
    </div>
  );
}
