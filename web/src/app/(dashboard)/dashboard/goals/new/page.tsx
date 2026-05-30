"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api, getErrorMessage } from "@/lib/api";
import { ArrowLeft, Sparkles } from "lucide-react";
import Link from "next/link";

export default function NewGoalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    group_id: "",
    title: "",
    description: "",
    deadline: "",
    priority: "medium",
    goal_type: "custom",
    decompose: true,
  });

  const { data: groups } = useQuery({
    queryKey: ["groups"],
    queryFn: () => api.get("/groups?limit=100").then((r) => r.data.data),
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/goals", form);
      router.push(`/dashboard/goals/${data.data.id}`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/goals" className="text-text-secondary hover:text-text transition-colors">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-2xl font-bold">Create Goal</h1>
      </div>

      {error && (
        <div className="rounded-lg bg-danger/10 p-4 text-sm text-danger">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="card space-y-5">
        {/* Group */}
        <div>
          <label className="mb-1.5 block text-sm font-medium">Group</label>
          <select
            value={form.group_id}
            onChange={(e) => setForm({ ...form, group_id: e.target.value })}
            required
            className="w-full rounded-lg border border-border bg-surface p-3 text-sm outline-none focus:border-primary"
          >
            <option value="">Select a group...</option>
            {(groups || []).map((g: any) => (
              <option key={g.id} value={g.id}>{g.display_name}</option>
            ))}
          </select>
        </div>

        {/* Title with AI hint */}
        <div>
          <label className="mb-1.5 flex items-center gap-2 text-sm font-medium">
            Goal Title
            <span className="flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
              <Sparkles className="h-3 w-3" /> AI will decompose
            </span>
          </label>
          <input
            type="text"
            placeholder="e.g. Plan bachelor party in Cancun"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
            className="w-full rounded-lg border border-border bg-surface p-3 text-sm outline-none focus:border-primary"
          />
        </div>

        {/* Description */}
        <div>
          <label className="mb-1.5 block text-sm font-medium">Description (optional)</label>
          <textarea
            placeholder="Add details — budget, dates, preferences..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={3}
            className="w-full rounded-lg border border-border bg-surface p-3 text-sm outline-none focus:border-primary resize-none"
          />
        </div>

        {/* Deadline + Priority + Type */}
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium">Deadline</label>
            <input
              type="date"
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
              className="w-full rounded-lg border border-border bg-surface p-3 text-sm outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium">Priority</label>
            <select
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
              className="w-full rounded-lg border border-border bg-surface p-3 text-sm outline-none focus:border-primary"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium">Goal Type</label>
            <select
              value={form.goal_type}
              onChange={(e) => setForm({ ...form, goal_type: e.target.value })}
              className="w-full rounded-lg border border-border bg-surface p-3 text-sm outline-none focus:border-primary"
            >
              <option value="travel">Travel</option>
              <option value="project">Project</option>
              <option value="fitness">Fitness</option>
              <option value="finance">Finance</option>
              <option value="event">Event</option>
              <option value="custom">Custom</option>
            </select>
          </div>
        </div>

        {/* AI Decompose toggle */}
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={form.decompose}
            onChange={(e) => setForm({ ...form, decompose: e.target.checked })}
            className="h-4 w-4 rounded border-border text-primary"
          />
          <div>
            <span className="text-sm font-medium">Auto-decompose into tasks</span>
            <p className="text-xs text-text-secondary">AI will break this goal into a task plan</p>
          </div>
        </label>

        <button
          type="submit"
          disabled={loading || !form.title || !form.group_id}
          className="btn-primary w-full disabled:opacity-50"
        >
          {loading ? "Creating..." : "Create Goal"}
        </button>
      </form>
    </div>
  );
}
