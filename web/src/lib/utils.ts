import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date): string {
  const d = new Date(date);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatRelativeDate(date: string | Date): string {
  const d = new Date(date);
  const now = new Date();
  const diffMs = d.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) return `${Math.abs(diffDays)} days overdue`;
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays <= 7) return `${diffDays} days left`;
  return formatDate(date);
}

export function getProgressEmoji(progress: number): string {
  if (progress >= 1) return "🎉";
  if (progress >= 0.75) return "🎯";
  if (progress >= 0.5) return "🔥";
  if (progress >= 0.25) return "🏃";
  return "📋";
}

export function getProgressColor(progress: number): string {
  if (progress >= 1) return "bg-secondary";
  if (progress >= 0.75) return "bg-secondary";
  if (progress >= 0.5) return "bg-accent";
  if (progress >= 0.25) return "bg-info";
  return "bg-muted";
}
