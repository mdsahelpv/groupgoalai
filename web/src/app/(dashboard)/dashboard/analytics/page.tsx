"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { Target, ListChecks, TrendingUp, Users } from "lucide-react";

export default function AnalyticsPage() {
  const { data: stats, isLoading, error } = useQuery({
    queryKey: ["analytics"],
    queryFn: () => api.get("/users/me/stats").then((r) => r.data),
  });

  if (isLoading) return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4"><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /><Skeleton className="h-32" /></div>;
  if (error) return <ErrorState message="Failed to load analytics" />;

  const s = stats?.data || stats || {};

  const metrics = [
    { label: "Total Goals", value: s.total_goals ?? 0, icon: Target, color: "text-primary" },
    { label: "Completed Goals", value: s.completed_goals ?? 0, icon: TrendingUp, color: "text-success" },
    { label: "Tasks Done", value: s.completed_tasks ?? 0, icon: ListChecks, color: "text-info" },
    { label: "Groups", value: s.total_groups ?? 0, icon: Users, color: "text-warning" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Analytics</h1>
        <p className="text-sm text-text-secondary">Your progress at a glance</p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((m) => (
          <Card key={m.label} className="flex items-center gap-4">
            <div className={`rounded-lg bg-surface-secondary p-3 ${m.color}`}><m.icon className="h-6 w-6" /></div>
            <div>
              <p className="text-2xl font-bold">{m.value}</p>
              <p className="text-xs text-text-secondary">{m.label}</p>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {s.completion_rate !== undefined && (
          <Card>
            <h2 className="text-lg font-semibold mb-4">Completion Rate</h2>
            <div className="flex items-end gap-2">
              <span className="text-4xl font-bold text-primary">{(s.completion_rate * 100).toFixed(0)}%</span>
              <span className="text-sm text-text-secondary mb-1">overall</span>
            </div>
            <div className="mt-4 h-2 rounded-full bg-surface-tertiary">
              <div className="h-full rounded-full bg-success" style={{ width: `${s.completion_rate * 100}%` }} />
            </div>
          </Card>
        )}
        {s.streak !== undefined && (
          <Card>
            <h2 className="text-lg font-semibold mb-4">Current Streak</h2>
            <div className="flex items-end gap-2">
              <span className="text-4xl font-bold text-warning">{s.streak}</span>
              <span className="text-sm text-text-secondary mb-1">days</span>
            </div>
            {s.longest_streak !== undefined && (
              <p className="mt-2 text-sm text-text-secondary">Longest: {s.longest_streak} days</p>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
