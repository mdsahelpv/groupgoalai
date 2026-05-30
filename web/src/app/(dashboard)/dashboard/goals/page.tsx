"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatRelativeDate, getProgressEmoji, cn } from "@/lib/utils";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useState } from "react";
import { ErrorState } from "@/components/shared/error-state";

export default function GoalsPage() {
  const [filter, setFilter] = useState("active");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["goals", filter],
    queryFn: () => api.get(`/goals?status=${filter}&limit=50`).then((r) => r.data.data),
  });

  if (error) return <ErrorState message="Failed to load goals" onRetry={() => refetch()} />;

  const goals = data || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Goals</h1>
        <Link
          href="/dashboard/goals/new"
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark transition-colors"
        >
          <Plus className="h-4 w-4" />
          New Goal
        </Link>
      </div>

      {/* Filters */}
      <div className="flex gap-2">
        {["active", "completed", "all"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-lg px-4 py-2 text-sm font-medium transition-colors",
              filter === f
                ? "bg-primary text-white"
                : "bg-surface-secondary text-text-secondary hover:bg-surface-tertiary"
            )}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="card h-36 animate-pulse bg-surface-tertiary" />
          ))}
        </div>
      ) : goals.length === 0 ? (
        <div className="card py-16 text-center">
          <div className="text-4xl">📋</div>
          <h3 className="mt-4 text-lg font-semibold">No {filter} goals</h3>
          <p className="mt-1 text-sm text-text-secondary">Create one to get started</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {goals.map((goal: any) => (
            <Link key={goal.id} href={`/dashboard/goals/${goal.id}`} className="card group">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold group-hover:text-primary transition-colors">
                    {goal.title}
                  </h3>
                  <p className="mt-1 text-xs text-text-secondary">{goal.group_name}</p>
                </div>
                <span className="text-xl">{getProgressEmoji(goal.progress)}</span>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-sm">
                  <span>{Math.round(goal.progress * 100)}%</span>
                  <span className="text-text-secondary">
                    {goal.completed_task_count}/{goal.task_count} tasks
                  </span>
                </div>
                <div className="mt-1 h-2 w-full rounded-full bg-surface-tertiary">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      goal.progress >= 0.75 ? "bg-secondary" : goal.progress >= 0.5 ? "bg-accent" : goal.progress >= 0.25 ? "bg-info" : "bg-muted"
                    )}
                    style={{ width: `${goal.progress * 100}%` }}
                  />
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-text-secondary">
                {goal.deadline && <span>{formatRelativeDate(goal.deadline)}</span>}
                <span className={cn(
                  "rounded-full px-2 py-0.5 text-xs font-medium",
                  goal.priority === "critical" ? "bg-danger/10 text-danger" :
                  goal.priority === "high" ? "bg-accent/20 text-accent-dark" :
                  "bg-surface-tertiary text-text-secondary"
                )}>
                  {goal.priority}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
