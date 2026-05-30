"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { api, getErrorMessage } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import Link from "next/link";
import { ArrowLeft, Bell, BellOff, Clock, MessageSquare } from "lucide-react";

const CHANNELS = [
  { id: "push", label: "Push", icon: Bell },
  { id: "whatsapp", label: "WhatsApp", icon: MessageSquare },
  { id: "telegram", label: "Telegram", icon: MessageSquare },
  { id: "slack", label: "Slack", icon: MessageSquare },
  { id: "discord", label: "Discord", icon: MessageSquare },
  { id: "email", label: "Email", icon: MessageSquare },
];

export default function NotificationsPage() {
  const { user } = useAuth();
  const [channels, setChannels] = useState<string[]>(["push", "whatsapp"]);
  const [quietStart, setQuietStart] = useState("22:00");
  const [quietEnd, setQuietEnd] = useState("08:00");
  const [maxDaily, setMaxDaily] = useState(3);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);

  useEffect(() => {
    if (user?.preferences) {
      setChannels(user.preferences.notification_channels || ["push", "whatsapp"]);
      setQuietStart(user.preferences.quiet_hours_start || "22:00");
      setQuietEnd(user.preferences.quiet_hours_end || "08:00");
      setMaxDaily(user.preferences.max_daily_nudges || 3);
    }
    setPageLoading(false);
  }, [user]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      await api.patch("/users/me", {
        preferences: {
          notification_channels: channels,
          quiet_hours_start: quietStart,
          quiet_hours_end: quietEnd,
          max_daily_nudges: maxDaily,
        },
      });
      toast.success("Notification preferences updated");
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setLoading(false); }
  }

  function toggleChannel(id: string) {
    setChannels((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  }

  if (pageLoading) {
    return (
      <div className="mx-auto max-w-xl space-y-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/settings" className="text-text-secondary hover:text-text"><ArrowLeft className="h-5 w-5" /></Link>
        <div>
          <h1 className="text-2xl font-bold">Notifications</h1>
          <p className="text-sm text-text-secondary">Control how and when you receive nudges</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <Card>
          <h2 className="text-lg font-semibold mb-4">Channels</h2>
          <div className="space-y-3">
            {CHANNELS.map((ch) => {
              const enabled = channels.includes(ch.id);
              return (
                <button type="button" key={ch.id} onClick={() => toggleChannel(ch.id)}
                  className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors ${enabled ? "border-primary bg-primary/5" : "border-border hover:bg-surface-secondary"}`}>
                  <div className={`rounded-lg p-2 ${enabled ? "bg-primary text-white" : "bg-surface-tertiary text-text-secondary"}`}>
                    <ch.icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">{ch.label}</p>
                  </div>
                  <div className={`h-5 w-5 rounded-full border-2 flex items-center justify-center ${enabled ? "border-primary bg-primary" : "border-border"}`}>
                    {enabled && <div className="h-2 w-2 rounded-full bg-white" />}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold mb-4">Quiet Hours</h2>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium mb-1">Start</label>
              <input type="time" value={quietStart} onChange={(e) => setQuietStart(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface p-3 text-sm outline-none focus:border-primary" />
            </div>
            <Clock className="h-4 w-4 text-text-secondary mt-6" />
            <div className="flex-1">
              <label className="block text-sm font-medium mb-1">End</label>
              <input type="time" value={quietEnd} onChange={(e) => setQuietEnd(e.target.value)}
                className="w-full rounded-lg border border-border bg-surface p-3 text-sm outline-none focus:border-primary" />
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold mb-4">Daily Limit</h2>
          <label className="block text-sm font-medium mb-1">Max nudges per day</label>
          <div className="flex items-center gap-3">
            <input type="range" min={1} max={10} value={maxDaily} onChange={(e) => setMaxDaily(Number(e.target.value))}
              className="flex-1 accent-primary" />
            <span className="text-lg font-bold text-primary w-8 text-center">{maxDaily}</span>
          </div>
        </Card>

        <Button type="submit" disabled={loading} className="w-full">
          {loading ? "Saving..." : "Save Preferences"}
        </Button>
      </form>
    </div>
  );
}
