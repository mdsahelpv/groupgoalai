import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, getErrorMessage } from "@/lib/api";
import { toast } from "sonner";

export function useCompleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => api.patch(`/tasks/${taskId}`, { status: "done" }).then((r) => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["goals"] }); toast.success("Task completed!"); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.patch(`/tasks/${id}`, data).then((r) => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["goals"] }); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}

export function useCreateTask(goalId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post(`/goals/${goalId}/tasks`, data).then((r) => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["goal", goalId] }); toast.success("Task added!"); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}
