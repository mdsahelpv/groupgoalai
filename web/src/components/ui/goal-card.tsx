"use client";

import Link from "next/link";
import { cn, formatRelativeDate, getProgressEmoji } from "@/lib/utils";
import { ProgressBar } from "./progress-bar";

interface GoalCardProps {
  id: string;
  title: string;
  groupName: string;
  progress: number;
  taskCount: number;
  completedCount: number;
  deadline?: string;
  priority: string;
}

export function GoalCard({
  id,
  title,
  groupName,
  progress,
  taskCount,
  completedCount,
  deadline,
  priority,
}: GoalCardProps) {
  return (
    <Link href={`/dashboard/goals/${id}`} className="card group">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <h3 className="font-semibold group-hover:text-primary transition-colors line-clamp-1">
            {title}
          </h3>
          <p className="mt-0.5 text-xs text-text-secondary">{groupName}</p>
        </div>
        <span className="text-xl shrink-0 ml-2">{getProgressEmoji(progress)}</span>
      </div>

      <ProgressBar value={progress} className="mt-3" />

      <div className="mt-3 flex items-center justify-between text-xs text-text-secondary">
        <span>{completedCount}/{taskCount} tasks</span>
        {deadline && <span>{formatRelativeDate(deadline)}</span>}
      </div>

      <div className="mt-2 flex items-center gap-2">
        <span className={cn(
          "rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider",
          priority === "critical" ? "bg-danger/10 text-danger" :
          priority === "high" ? "bg-accent/20 text-accent-dark" :
          priority === "medium" ? "bg-info/10 text-info" :
          "bg-surface-tertiary text-text-tertiary"
        )}>
          {priority}
        </span>
      </div>
    </Link>
  );
}
