"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { api, getErrorMessage } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Download, Trash2, Shield, Eye } from "lucide-react";

export default function PrivacyPage() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleExport() {
    setExporting(true);
    try {
      const res = await api.get("/users/me/export");
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "my-data-export.json"; a.click();
      URL.revokeObjectURL(url);
      toast.success("Data exported successfully");
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setExporting(false); }
  }

  async function handleDelete() {
    if (!confirm("Are you sure you want to permanently delete your account and all associated data? This cannot be undone.")) return;
    setDeleting(true);
    try {
      await api.delete("/users/me");
      logout();
      router.push("/");
      toast.success("Account deleted");
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setDeleting(false); }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/settings" className="text-text-secondary hover:text-text"><ArrowLeft className="h-5 w-5" /></Link>
        <div>
          <h1 className="text-2xl font-bold">Privacy</h1>
          <p className="text-sm text-text-secondary">Manage your data and privacy settings</p>
        </div>
      </div>

      <Card>
        <div className="flex items-start gap-4">
          <div className="rounded-lg bg-info/10 p-2 text-info"><Shield className="h-5 w-5" /></div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold">Data Processing</h2>
            <p className="mt-1 text-sm text-text-secondary">
              We process your chat messages and goal data to provide personalized nudges and insights.
              Conversation memories are automatically deleted after 30 days.
            </p>
            {user && (
              <p className="mt-2 text-xs text-text-secondary">
                Account created: {new Date(user.created_at).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-start gap-4">
          <div className="rounded-lg bg-accent/10 p-2 text-accent"><Eye className="h-5 w-5" /></div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold">Data Access</h2>
            <p className="mt-1 text-sm text-text-secondary">
              You have the right to access all data we hold about you. Export your data in JSON format.
            </p>
            <Button onClick={handleExport} disabled={exporting} variant="outline" size="sm" className="mt-3">
              <Download className="mr-1.5 h-4 w-4" />{exporting ? "Exporting..." : "Export My Data"}
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-start gap-4">
          <div className="rounded-lg bg-info/10 p-2 text-info"><Shield className="h-5 w-5" /></div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold">Third-Party Integrations</h2>
            <p className="mt-1 text-sm text-text-secondary">
              Connected integrations (Google Docs, Trello, etc.) are governed by their own privacy policies.
              We only access data necessary to perform the requested actions.
            </p>
          </div>
        </div>
      </Card>

      <div className="rounded-xl border border-danger/30 bg-danger/5 p-6">
        <div className="flex items-start gap-4">
          <div className="rounded-lg bg-danger/10 p-2 text-danger"><Trash2 className="h-5 w-5" /></div>
          <div className="flex-1">
            <h2 className="text-lg font-semibold text-danger">Delete Account</h2>
            <p className="mt-1 text-sm text-text-secondary">
              Permanently delete your account and all associated data. This action cannot be undone.
              Your data will be removed within 30 days.
            </p>
            <Button onClick={handleDelete} disabled={deleting} className="mt-3 bg-danger text-white hover:bg-danger-dark">
              <Trash2 className="mr-1.5 h-4 w-4" />{deleting ? "Deleting..." : "Delete My Account"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
