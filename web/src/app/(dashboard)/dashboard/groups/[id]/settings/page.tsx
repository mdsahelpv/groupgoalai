"use client";

import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, getErrorMessage } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/shared/error-state";
import { toast } from "sonner";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function GroupSettingsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();

  const { data: group, isLoading } = useQuery({
    queryKey: ["group", id],
    queryFn: () => api.get(`/groups/${id}`).then((r) => r.data.data),
    enabled: !!id,
  });

  const [displayName, setDisplayName] = useState("");

  const updateMutation = useMutation({
    mutationFn: (data: any) => api.patch(`/groups/${id}`, data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["group", id] }); toast.success("Settings updated"); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-64" /></div>;
  if (!group) return <ErrorState message="Group not found" />;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href={`/dashboard/groups/${id}`} className="text-text-secondary hover:text-text"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="text-2xl font-bold">Group Settings</h1>
      </div>

      <Card>
        <form onSubmit={(e) => { e.preventDefault(); updateMutation.mutate({ display_name: displayName || undefined }); }}
          className="space-y-5"
        >
          <Input label="Display Name" id="name" placeholder={group.display_name}
            value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          <div className="text-sm text-text-secondary">Platform: {group.platform} · Language: {group.language}</div>
          <Button type="submit" disabled={!displayName}>Save</Button>
        </form>
      </Card>
    </div>
  );
}
