"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, getErrorMessage } from "@/lib/api";
import { formatRelativeDate, getProgressEmoji, cn } from "@/lib/utils";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Circle, Clock, AlertCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

const statusIcons: Record<string, any> = {
  done: CheckCircle2,
  in_progress: Clock,
  blocked: AlertCircle,
  pending: Circle,
};

const statusColors: Record<string, string> = {
  done: "text-secondary",
  in_progress: "text-info",
  blocked: "text-danger",
  pending: "text-muted",
};

export default function GoalDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const router = useRouter();

  const { data: goal, isLoading } = useQuery({
    queryKey: ["goal", id],
    queryFn: () => api.get(`/goals/${id}`).then((r) => r.data.data),
  });

  const completeMutation = useMutation({
    mutationFn: () => api.post(`/goals/${id}/complete`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["goal", id] });
      toast.success(data.data.data.celebration?.message || "Goal completed! 🎉");
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const completeTaskMutation = useMutation({
    mutationFn: (taskId: string) => api.patch(`/tasks/${taskId}`, { status: "done" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["goal", id] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-surface-tertiary" />
        <div className="card h-96 animate-pulse bg-surface-tertiary" />
      </div>
    );
  }

  if (!goal) {
    return (
      <div className="card py-16 text-center">
        <div className="text-4xl">😕</div>
        <h3 className="mt-4 text-lg font-semibold">Goal not found</h3>
        <Link href="/dashboard/goals" className="btn-primary mt-4 inline-block">Back to Goals</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/dashboard/goals" className="text-text-secondary hover:text-text transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{goal.title}</h1>
          <p className="text-sm text-text-secondary">{goal.group_name}</p>
        </div>
        <span className="text-3xl">{getProgressEmoji(goal.progress)}</span>
      </div>

      {/* Progress Card */}
      <div className="card">
        <div className="flex items-center justify-between">
          <span className="text-lg font-semibold">
            {Math.round(goal.progress * 100)}% Complete
          </span>
          <span className="text-sm text-text-secondary">
            {goal.completed_task_count}/{goal.task_count} tasks
          </span>
        </div>
        <div className="mt-2 h-3 w-full rounded-full bg-surface-tertiary">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-500",
              goal.progress >= 0.75 ? "bg-secondary" : goal.progress >= 0.5 ? "bg-accent" : goal.progress >= 0.25 ? "bg-info" : "bg-muted"
            )}
            style={{ width: `${goal.progress * 100}%` }}
          />
        </div>

        {goal.deadline && (
          <div className="mt-3 text-sm text-text-secondary">
            Due: {formatRelativeDate(goal.deadline)}
          </div>
        )}

        {goal.description && (
          <p className="mt-4 text-sm text-text-secondary">{goal.description}</p>
        )}

        {goal.progress < 1 && (
          <button
            onClick={() => completeMutation.mutate()}
            disabled={goal.tasks?.some((t: any) => t.status !== "done" && t.status !== "skipped")}
            className="btn-primary mt-4 disabled:opacity-50"
          >
            {completeMutation.isPending ? "Completing..." : "Mark Goal Complete"}
          </button>
        )}
      </div>

      {/* State Machine */}
      {goal.state_machine && (
        <div className="card">
          <h2 className="mb-3 text-lg font-semibold">Progress</h2>
          <div className="flex items-center gap-2 text-sm">
            <span className={cn(
              "rounded-full px-3 py-1 text-xs font-medium",
              goal.state_machine.current_state === "completed" ? "bg-secondary/20 text-secondary" :
              goal.state_machine.current_state === "blocked" ? "bg-danger/20 text-danger" :
              "bg-primary/10 text-primary"
            )}>
              {goal.state_machine.current_state}
            </span>
          </div>
        </div>
      )}

      {/* Tasks */}
      <div>
        <h2 className="mb-4 text-lg font-semibold">Tasks ({goal.tasks?.length || 0})</h2>
        <div className="space-y-2">
          {goal.tasks?.map((task: any) => {
            const Icon = statusIcons[task.status] || Circle;
            const color = statusColors[task.status] || "text-muted";

            return (
              <div
                key={task.id}
                className={cn(
                  "card flex items-center gap-4 py-3",
                  task.status === "done" && "opacity-60"
                )}
              >
                <button
                  onClick={() => {
                    if (task.status !== "done") completeTaskMutation.mutate(task.id);
                  }}
                  className={cn("transition-colors hover:scale-110", color)}
                  disabled={task.status === "done" || completeTaskMutation.isPending}
                >
                  <Icon className="h-5 w-5" />
                </button>
                <div className="flex-1">
                  <div className={cn(
                    "text-sm font-medium",
                    task.status === "done" && "line-through"
                  )}>
                    {task.title}
                  </div>
                  {task.assignee && (
                    <div className="text-xs text-text-secondary">
                      {task.assignee.name}
                    </div>
                  )}
                </div>
                {task.integration?.status === "completed" && (
                  <span className="text-xs text-secondary">Auto</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
