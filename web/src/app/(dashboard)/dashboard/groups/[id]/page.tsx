"use client";

import { useParams } from "next/navigation";
import { useGroup } from "@/hooks/use-groups";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PlatformBadge } from "@/components/shared/platform-badge";
import { ErrorState } from "@/components/shared/error-state";
import Link from "next/link";
import { ArrowLeft, Settings } from "lucide-react";

export default function GroupDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: group, isLoading, error } = useGroup(id);

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div>;
  if (error || !group) return <ErrorState message="Group not found" />;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/groups" className="text-text-secondary hover:text-text"><ArrowLeft className="h-5 w-5" /></Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{group.display_name}</h1>
          <PlatformBadge platform={group.platform} />
        </div>
        <Link href={`/dashboard/groups/${id}/settings`}
          className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm hover:bg-surface-secondary"
        ><Settings className="h-4 w-4" /> Settings</Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <h2 className="text-lg font-semibold mb-4">Active Goals ({group.goals?.length || 0})</h2>
            {group.goals?.length === 0 ? (
              <p className="text-sm text-text-secondary py-4 text-center">No active goals</p>
            ) : (
              <div className="space-y-2">
                {group.goals?.map((g: any) => (
                  <Link key={g.id} href={`/dashboard/goals/${g.id}`}
                    className="flex items-center justify-between rounded-lg border border-border p-3 hover:bg-surface-secondary transition-colors"
                  >
                    <span className="text-sm font-medium">{g.title}</span>
                    <Badge variant={g.status === "completed" ? "success" : "info"}>{g.status}</Badge>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <h2 className="text-lg font-semibold mb-4">Members ({group.members?.length || 0})</h2>
            <div className="space-y-3">
              {group.members?.map((m: any) => (
                <div key={m.user_id} className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
                    {(m.display_name || "U").charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{m.display_name || "Unknown"}</p>
                    <p className="text-xs text-text-secondary capitalize">{m.role}</p>
                  </div>
                  <Badge variant={m.response_rate >= 0.8 ? "success" : m.response_rate >= 0.5 ? "warning" : "danger"}>
                    {Math.round(m.response_rate * 100)}%
                  </Badge>
                </div>
              ))}
            </div>
          </Card>

          {group.tone_profile && (
            <Card>
              <h2 className="text-lg font-semibold mb-3">Tone Profile</h2>
              <div className="space-y-2 text-sm">
                {["formality", "enthusiasm", "directness", "humor"].map((trait) => (
                  <div key={trait}>
                    <div className="flex justify-between mb-1">
                      <span className="capitalize text-text-secondary">{trait}</span>
                      <span>{Math.round((group.tone_profile[trait] || 0) * 100)}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-tertiary">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(group.tone_profile[trait] || 0) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
