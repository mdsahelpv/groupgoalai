import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, getErrorMessage } from "@/lib/api";
import { toast } from "sonner";

export function useGoals(filter = "active") {
  return useQuery({
    queryKey: ["goals", filter],
    queryFn: () => api.get(`/goals?status=${filter}&limit=50`).then((r) => r.data.data),
  });
}

export function useGoal(id: string) {
  return useQuery({
    queryKey: ["goal", id],
    queryFn: () => api.get(`/goals/${id}`).then((r) => r.data.data),
    enabled: !!id,
  });
}

export function useCreateGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/goals", data).then((r) => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["goals"] }); toast.success("Goal created!"); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useCompleteGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post(`/goals/${id}/complete`).then((r) => r.data.data),
    onSuccess: (data) => { qc.invalidateQueries({ queryKey: ["goals"] }); toast.success(data.celebration?.message || "Goal completed! 🎉"); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useDecomposeGoal() {
  return useMutation({
    mutationFn: (data: { title: string; description?: string; goal_type?: string }) =>
      api.post("/goals/decompose", data).then((r) => r.data.data),
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}
