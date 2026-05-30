"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, getErrorMessage } from "@/lib/api";
import { PLATFORMS } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NewGroupPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ display_name: "", platform: "whatsapp", platform_group_id: "", language: "en" });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/groups", form);
      router.push(`/dashboard/groups/${data.data.id}`);
    } catch (err) { setError(getErrorMessage(err)); }
    finally { setLoading(false); }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/groups" className="text-text-secondary hover:text-text"><ArrowLeft className="h-5 w-5" /></Link>
        <h1 className="text-2xl font-bold">Add Group</h1>
      </div>
      {error && <div className="rounded-lg bg-danger/10 p-4 text-sm text-danger">{error}</div>}
      <Card>
        <form onSubmit={handleSubmit} className="space-y-5">
          <Input label="Group Name" id="name" placeholder="e.g. Trip Planning" value={form.display_name}
            onChange={(e) => setForm({ ...form, display_name: e.target.value })} required />
          <Select label="Platform" value={form.platform}
            onChange={(e) => setForm({ ...form, platform: e.target.value })}
            options={PLATFORMS.map((p) => ({ value: p, label: p.charAt(0).toUpperCase() + p.slice(1) }))}
          />
          <Input label="Platform Group ID" id="pid" placeholder="Group chat ID from the platform" value={form.platform_group_id}
            onChange={(e) => setForm({ ...form, platform_group_id: e.target.value })} required />
          <div className="flex gap-4">
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? "Adding..." : "Add Group"}
            </Button>
            <Link href="/dashboard/groups"><Button variant="outline" type="button">Cancel</Button></Link>
          </div>
        </form>
      </Card>
    </div>
  );
}
