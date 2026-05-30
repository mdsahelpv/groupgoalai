"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { formatRelativeDate, getProgressEmoji, cn } from "@/lib/utils";
import Link from "next/link";
import { Plus, Target, ListChecks, Bell } from "lucide-react";
import { ErrorState } from "@/components/shared/error-state";

export default function DashboardPage() {
  const { data: goalsData, isLoading: goalsLoading, error: goalsError, refetch: refetchGoals } = useQuery({
    queryKey: ["goals", "active"],
    queryFn: () => api.get("/goals?status=active&limit=10").then((r) => r.data.data),
  });

  const { data: tasksData, error: tasksError, refetch: refetchTasks } = useQuery({
    queryKey: ["tasks", "my"],
    queryFn: () => api.get("/tasks").then((r) => r.data.data),
  });

  const { data: nudgesData, error: nudgesError, refetch: refetchNudges } = useQuery({
    queryKey: ["nudges"],
    queryFn: () => api.get("/nudges?status=sent&limit=5").then((r) => r.data.data),
  });

  if (goalsError || tasksError || nudgesError) {
    return <ErrorState message="Failed to load dashboard" onRetry={() => { refetchGoals(); refetchTasks(); refetchNudges(); }} />;
  }

  const goals = goalsData || [];
  const tasks = tasksData || [];
  const nudges = nudgesData || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-text-secondary">Here&apos;s your progress across all groups</p>
        </div>
        <Link
          href="/dashboard/goals/new"
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark transition-colors"
        >
          <Plus className="h-4 w-4" />
          New Goal
        </Link>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { icon: Target, label: "Active Goals", value: goals.length, color: "text-primary" },
          { icon: ListChecks, label: "My Tasks", value: tasks.length, color: "text-secondary" },
          { icon: Bell, label: "Unread Nudges", value: nudges.length, color: "text-accent-dark" },
        ].map((stat) => (
          <div key={stat.label} className="card flex items-center gap-4">
            <div className={cn("rounded-lg bg-surface-secondary p-3", stat.color)}>
              <stat.icon className="h-6 w-6" />
            </div>
            <div>
              <div className="text-2xl font-bold">{stat.value}</div>
              <div className="text-sm text-text-secondary">{stat.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Active Goals */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Active Goals</h2>
          <Link href="/dashboard/goals" className="text-sm text-primary hover:underline">
            View all
          </Link>
        </div>

        {goalsLoading ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="card h-32 animate-pulse bg-surface-tertiary" />
            ))}
          </div>
        ) : goals.length === 0 ? (
          <div className="card py-12 text-center">
            <div className="text-4xl">🎯</div>
            <h3 className="mt-4 text-lg font-semibold">No goals yet</h3>
            <p className="mt-1 text-sm text-text-secondary">Ready to plan something?</p>
            <Link
              href="/dashboard/goals/new"
              className="btn-primary mt-4 inline-block"
            >
              Create your first goal
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {goals.slice(0, 4).map((goal: any) => (
              <Link key={goal.id} href={`/dashboard/goals/${goal.id}`} className="card group">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold group-hover:text-primary transition-colors">
                      {goal.title}
                    </h3>
                    <p className="mt-1 text-xs text-text-secondary">{goal.group_name}</p>
                  </div>
                  <span className="text-2xl">{getProgressEmoji(goal.progress)}</span>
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
                        "h-full rounded-full transition-all duration-500",
                        goal.progress >= 0.5 ? "bg-secondary" : goal.progress >= 0.25 ? "bg-accent" : "bg-info"
                      )}
                      style={{ width: `${goal.progress * 100}%` }}
                    />
                  </div>
                </div>

                {goal.deadline && (
                  <div className="mt-3 text-xs text-text-secondary">
                    Due: {formatRelativeDate(goal.deadline)}
                  </div>
                )}
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Recent Nudges */}
      {nudges.length > 0 && (
        <div>
          <h2 className="mb-4 text-lg font-semibold">Recent Check-ins</h2>
          <div className="space-y-2">
            {nudges.slice(0, 3).map((nudge: any) => (
              <div key={nudge.id} className="card flex items-start gap-3 py-3">
                <Bell className="mt-0.5 h-4 w-4 text-primary" />
                <div>
                  <p className="text-sm">{nudge.content}</p>
                  <p className="mt-1 text-xs text-text-secondary">
                    {nudge.goal_title} · {nudge.sent_at ? formatRelativeDate(nudge.sent_at) : ""}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
