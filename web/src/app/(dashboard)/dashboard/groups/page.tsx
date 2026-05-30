"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { EmptyState } from "@/components/shared/empty-state";
import { CardSkeleton } from "@/components/ui/skeleton";
import { PlatformBadge } from "@/components/shared/platform-badge";
import Link from "next/link";
import { Plus, Users } from "lucide-react";
import { ErrorState } from "@/components/shared/error-state";

export default function GroupsPage() {
  const { data: groups, isLoading, error, refetch } = useQuery({
    queryKey: ["groups"],
    queryFn: () => api.get("/groups?limit=100").then((r) => r.data.data),
  });

  if (error) return <ErrorState message="Failed to load groups" onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Groups</h1>
          <p className="text-sm text-text-secondary">All your connected groups</p>
        </div>
        <Link href="/dashboard/groups/new"
          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark transition-colors"
        >
          <Plus className="h-4 w-4" /> New Group
        </Link>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => <CardSkeleton key={i} />)}
        </div>
      ) : !groups?.length ? (
        <EmptyState icon="👥" title="No groups yet" description="Connect a group to get started"
          action={{ href: "/dashboard/groups/new", label: "Add Group" }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((g: any) => (
            <Link key={g.id} href={`/dashboard/groups/${g.id}`} className="card group">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h3 className="font-semibold group-hover:text-primary transition-colors">{g.display_name}</h3>
                  <PlatformBadge platform={g.platform} />
                </div>
                <Users className="h-5 w-5 text-text-tertiary" />
              </div>
              <div className="mt-4 flex gap-4 text-sm text-text-secondary">
                <span>{g.goal_count} goals</span>
                <span>{g.member_count} members</span>
              </div>
              <div className="mt-2 text-xs text-text-tertiary capitalize">{g.language}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
