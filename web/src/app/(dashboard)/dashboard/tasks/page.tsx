"use client";

import { useState } from "react";
import { useQuery, useQueries, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, getErrorMessage } from "@/lib/api";
import { formatRelativeDate, cn } from "@/lib/utils";
import { CheckCircle2, Circle, Clock, AlertCircle, Loader2, ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";

const statusIcons: Record<string, any> = {
  done: CheckCircle2,
  in_progress: Clock,
  blocked: AlertCircle,
  pending: Circle,
};

const FILTERS = ["all", "pending", "in_progress", "done"] as const;

export default function TasksPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<string>("all");
  const [expandedGoals, setExpandedGoals] = useState<Set<string>>(new Set());

  const { data: goals, isLoading, error, refetch } = useQuery({
    queryKey: ["goals", "all"],
    queryFn: () => api.get("/goals?limit=50").then((r) => r.data.data),
  });

  const goalIds = (goals || []).map((g: any) => g.id);

  const taskQueries = useQueries({
    queries: goalIds.map((id: string) => ({
      queryKey: ["tasks", "goal", id],
      queryFn: () => api.get(`/goals/${id}/tasks`).then((r) => r.data.data),
      enabled: !!id,
    })),
  });

  const completeMutation = useMutation({
    mutationFn: ({ taskId, status }: { taskId: string; status: string }) =>
      api.patch(`/tasks/${taskId}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      toast.success("Task updated!");
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const allTasks = (goals || []).flatMap((goal: any) => {
    const goalTasks: any[] = (taskQueries as any[]).find((q: any) => q.data && goal.id)?.data || [];
    return goalTasks.map((t: any) => ({ ...t, goal_id: goal.id, goal_title: goal.title, group_name: goal.group_name }));
  });

  const filteredTasks = filter === "all" ? allTasks : allTasks.filter((t: any) => t.status === filter);
  const pendingCount = allTasks.filter((t: any) => t.status !== "done").length;

  function toggleExpand(goalId: string) {
    setExpandedGoals((prev) => {
      const next = new Set(prev);
      if (next.has(goalId)) next.delete(goalId); else next.add(goalId);
      return next;
    });
  }

  if (error) return <ErrorState message="Failed to load tasks" onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">My Tasks</h1>
        <p className="text-sm text-text-secondary">{pendingCount} tasks need attention</p>
      </div>

      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={cn("rounded-lg px-3 py-1.5 text-sm transition-colors",
              filter === f ? "bg-primary text-white" : "bg-surface-secondary text-text-secondary hover:bg-surface-tertiary"
            )}>
            {f === "all" ? `All (${allTasks.length})` : `${f.replace("_", " ")} (${allTasks.filter((t: any) => t.status === f).length})`}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[1, 2, 3].map(i => <Skeleton key={i} className="h-24" />)}</div>
      ) : filteredTasks.length === 0 ? (
        <EmptyState icon="✅" title="All caught up!" description="No tasks match your filter" action={{ href: "/dashboard/goals/new", label: "Create a goal" }} />
      ) : (
        <div className="space-y-2">
          {Object.entries(
            filteredTasks.reduce((acc: any, t: any) => {
              const key = t.goal_id;
              if (!acc[key]) acc[key] = { goal_id: t.goal_id, goal_title: t.goal_title, group_name: t.group_name, tasks: [] };
              acc[key].tasks.push(t);
              return acc;
            }, {})
          ).map(([goalId, group]: [string, any]) => (
            <Card key={goalId}>
              <button onClick={() => toggleExpand(goalId)}
                className="flex w-full items-center gap-2 p-3 text-left hover:bg-surface-secondary/50 rounded-lg transition-colors">
                {expandedGoals.has(goalId) ? <ChevronDown className="h-4 w-4 text-text-secondary" /> : <ChevronRight className="h-4 w-4 text-text-secondary" />}
                <div className="flex-1">
                  <span className="text-sm font-medium">{group.goal_title}</span>
                  <span className="ml-2 text-xs text-text-secondary">{group.group_name}</span>
                </div>
                <Badge variant={group.tasks.some((t: any) => t.status === "done") ? "success" : "default"}>
                  {group.tasks.filter((t: any) => t.status === "done").length}/{group.tasks.length} done
                </Badge>
              </button>
              {expandedGoals.has(goalId) && (
                <div className="border-t border-border px-3 pb-2">
                  {group.tasks.map((task: any) => {
                    const StatusIcon = statusIcons[task.status] || Circle;
                    const isUpdating = completeMutation.isPending;
                    return (
                      <div key={task.id} className="flex items-center gap-3 py-2 group">
                        <button onClick={() => {
                          const newStatus = task.status === "done" ? "pending" : "done";
                          completeMutation.mutate({ taskId: task.id, status: newStatus });
                        }} disabled={isUpdating}
                          className={cn("shrink-0", task.status === "done" ? "text-success" : "text-text-secondary hover:text-success")}>
                          {isUpdating ? <Loader2 className="h-5 w-5 animate-spin" /> : <StatusIcon className="h-5 w-5" />}
                        </button>
                        <div className="flex-1 min-w-0">
                          <span className={cn("text-sm", task.status === "done" && "line-through text-text-secondary")}>
                            {task.title}
                          </span>
                          {task.assignee && <span className="ml-2 text-xs text-text-secondary">— {task.assignee.name}</span>}
                        </div>
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Badge variant={task.priority === "high" || task.priority === "critical" ? "danger" : "default"}>
                            {task.priority}
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                  <a href={`/dashboard/goals/${goalId}`}
                    className="mt-1 block text-xs text-primary hover:underline">
                    View full goal →
                  </a>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
