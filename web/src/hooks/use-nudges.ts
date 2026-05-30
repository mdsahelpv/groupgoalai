import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, getErrorMessage } from "@/lib/api";
import { toast } from "sonner";

export function useNudges(status?: string) {
  return useQuery({
    queryKey: ["nudges", status],
    queryFn: () => api.get(`/nudges${status ? `?status=${status}` : ""}`).then((r) => r.data.data),
  });
}

export function useRecordNudgeEffect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: string }) =>
      api.post(`/nudges/${id}/effect`, { follow_up_action: action }).then((r) => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["nudges"] }); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}
