import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, getErrorMessage } from "@/lib/api";
import { toast } from "sonner";

export function useGroups() {
  return useQuery({
    queryKey: ["groups"],
    queryFn: () => api.get("/groups?limit=100").then((r) => r.data.data),
  });
}

export function useGroup(id: string) {
  return useQuery({
    queryKey: ["group", id],
    queryFn: () => api.get(`/groups/${id}`).then((r) => r.data.data),
    enabled: !!id,
  });
}

export function useCreateGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post("/groups", data).then((r) => r.data.data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["groups"] }); toast.success("Group created!"); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });
}
