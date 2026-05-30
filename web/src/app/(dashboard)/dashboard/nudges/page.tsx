"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, getErrorMessage } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorState } from "@/components/shared/error-state";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";

export default function NudgesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: nudges, isLoading, error, refetch } = useQuery({
    queryKey: ["nudges"],
    queryFn: () => api.get("/nudges?status=sent").then((r) => r.data.data),
    refetchInterval: 30000,
  });

  const respondMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.patch(`/nudges/${id}`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["nudges"] }),
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (error) {
    return <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Nudges</h1>
        <p className="text-sm text-text-secondary">Check-ins and action reminders</p>
      </div>
      <ErrorState message="Failed to load nudges" onRetry={() => refetch()} />
    </div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Nudges</h1>
        <p className="text-sm text-text-secondary">Check-ins and action reminders</p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24" />)}
        </div>
      ) : !nudges?.length ? (
        <EmptyState icon="🔔" title="All caught up"
          description="You have no pending nudges right now" />
      ) : (
        <div className="space-y-3">
          {nudges.map((nudge: any) => (
            <Card key={nudge.id} className={`border-l-4 ${nudge.priority === "high" ? "border-l-danger" : nudge.priority === "medium" ? "border-l-warning" : "border-l-info"}`}>
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <p className="text-sm">{nudge.text}</p>
                  <p className="mt-1 text-xs text-text-secondary">
                    {nudge.goal ? `Goal: ${nudge.goal.title}` : nudge.task ? `Task: ${nudge.task.title}` : ""}
                    {nudge.due_by && ` · Due: ${new Date(nudge.due_by).toLocaleDateString()}`}
                  </p>
                  <div className="mt-2 flex gap-2">
                    {nudge.tags?.map((t: string) => <Badge key={t} variant="info">{t}</Badge>)}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => respondMutation.mutate({ id: nudge.id, status: "completed" })}
                    disabled={respondMutation.isPending}
                    className="flex items-center gap-1 rounded-lg bg-success/10 px-3 py-1.5 text-xs text-success hover:bg-success/20 disabled:opacity-50"
                  >{respondMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle className="h-3 w-3" />} Done</button>
                  <button onClick={() => respondMutation.mutate({ id: nudge.id, status: "dismissed" })}
                    disabled={respondMutation.isPending}
                    className="flex items-center gap-1 rounded-lg bg-danger/10 px-3 py-1.5 text-xs text-danger hover:bg-danger/20 disabled:opacity-50"
                  ><XCircle className="h-3 w-3" /> Dismiss</button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
