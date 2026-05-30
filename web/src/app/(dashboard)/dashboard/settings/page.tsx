"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { api, getErrorMessage } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) return;
    setLoading(true);
    try {
      await api.patch("/users/me", { display_name: displayName });
      toast.success("Profile updated");
      setDisplayName("");
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setLoading(false); }
  }

  async function handleDelete() {
    if (!confirm("Are you sure you want to delete your account? This cannot be undone.")) return;
    try {
      await api.delete("/users/me");
      logout();
      router.push("/");
    } catch (err) { toast.error(getErrorMessage(err)); }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-text-secondary">Manage your profile and preferences</p>
      </div>

      <Card>
        <h2 className="text-lg font-semibold mb-4">Profile</h2>
        <form onSubmit={handleUpdate} className="space-y-4">
          <Input label="Phone" id="phone" value={user?.phone || ""} disabled />
          <Input label="Display Name" id="name" placeholder={user?.display_name || "Set display name"}
            value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          <Button type="submit" disabled={loading || !displayName.trim()}>
            {loading ? "Saving..." : "Save Changes"}
          </Button>
        </form>
      </Card>

      <div className="rounded-xl border border-danger/30 bg-danger/5 p-6">
        <h2 className="text-lg font-semibold text-danger mb-2">Danger Zone</h2>
        <p className="text-sm text-text-secondary mb-4">Permanently delete your account and all data.</p>
        <Button onClick={handleDelete} className="bg-danger text-white hover:bg-danger-dark">Delete Account</Button>
      </div>
    </div>
  );
}
